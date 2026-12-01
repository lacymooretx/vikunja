// Vikunja is a to-do list application to facilitate your life.
// Copyright 2018-present Vikunja and contributors. All rights reserved.
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.

package models

import (
	"testing"

	"code.vikunja.io/api/pkg/db"
	"code.vikunja.io/api/pkg/user"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestTaskCollection_appendViewSort(t *testing.T) {
	t.Run("no view sort leaves the request alone", func(t *testing.T) {
		tf := &TaskCollection{SortBy: []string{"id"}, OrderBy: []string{"desc"}}
		tf.appendViewSort(&TaskCollection{})
		assert.Equal(t, []string{"id"}, tf.SortBy)
		assert.Equal(t, []string{"desc"}, tf.OrderBy)
	})
	t.Run("view sort is used when the request has none", func(t *testing.T) {
		tf := &TaskCollection{}
		tf.appendViewSort(&TaskCollection{SortBy: []string{"priority", "due_date"}, OrderBy: []string{"desc"}})
		assert.Equal(t, []string{"priority", "due_date"}, tf.SortBy)
		assert.Equal(t, []string{"desc", "asc"}, tf.OrderBy)
	})
	t.Run("request sort comes first and order_by stays aligned", func(t *testing.T) {
		tf := &TaskCollection{SortBy: []string{"title", "done"}, OrderBy: []string{"desc"}}
		tf.appendViewSort(&TaskCollection{SortBy: []string{"priority", "title"}, OrderBy: []string{"desc", "asc"}})
		assert.Equal(t, []string{"title", "done", "priority"}, tf.SortBy)
		assert.Equal(t, []string{"desc", "asc", "desc"}, tf.OrderBy)
	})
}

func TestKanbanSortParams(t *testing.T) {
	t.Run("defaults to drag position", func(t *testing.T) {
		sort := kanbanSortParams(nil, 4)
		require.Len(t, sort, 1)
		assert.Equal(t, taskPropertyPosition, sort[0].sortBy)
		assert.Equal(t, int64(4), sort[0].projectViewID)
		assert.Equal(t, orderAscending, sort[0].orderBy)
	})
	t.Run("keeps a requested sort with position as tiebreaker", func(t *testing.T) {
		sort := kanbanSortParams([]*sortParam{
			{sortBy: taskPropertyPriority, orderBy: orderDescending},
			{sortBy: taskPropertyPosition, orderBy: orderAscending, projectViewID: 99},
		}, 4)
		require.Len(t, sort, 2)
		assert.Equal(t, taskPropertyPriority, sort[0].sortBy)
		assert.Equal(t, orderDescending, sort[0].orderBy)
		assert.Equal(t, taskPropertyPosition, sort[1].sortBy)
		assert.Equal(t, int64(4), sort[1].projectViewID)
	})
	t.Run("drops duplicate position params", func(t *testing.T) {
		sort := kanbanSortParams([]*sortParam{
			{sortBy: taskPropertyPosition, orderBy: orderAscending},
			{sortBy: taskPropertyPosition, orderBy: orderAscending},
		}, 4)
		require.Len(t, sort, 1)
	})
}

func assertPriorityDescending(t *testing.T, tasks []*Task) {
	t.Helper()
	for i := 1; i < len(tasks); i++ {
		assert.GreaterOrEqual(t, tasks[i-1].Priority, tasks[i].Priority,
			"task %d (priority %d) should not come before task %d (priority %d)",
			tasks[i-1].ID, tasks[i-1].Priority, tasks[i].ID, tasks[i].Priority)
	}
}

func TestTaskCollection_ReadAll_ViewSavedSort(t *testing.T) {
	db.LoadAndAssertFixtures(t)
	s := db.NewSession()
	defer s.Close()

	u := &user.User{ID: 1}

	// Table view 3 of project 1 gets a saved sort of priority, high first.
	_, err := s.ID(3).Cols("filter").Update(&ProjectView{
		Filter: &TaskCollection{SortBy: []string{taskPropertyPriority}, OrderBy: []string{orderDescending.String()}},
	})
	require.NoError(t, err)

	c := &TaskCollection{ProjectID: 1, ProjectViewID: 3}
	res, _, _, err := c.ReadAll(s, u, "", 0, 50)
	require.NoError(t, err)
	tasks, ok := res.([]*Task)
	require.True(t, ok)
	require.NotEmpty(t, tasks)

	hasPriority := false
	for _, task := range tasks {
		if task.Priority > 0 {
			hasPriority = true
		}
	}
	require.True(t, hasPriority, "fixtures should include tasks with a priority")
	assertPriorityDescending(t, tasks)
}

func TestTaskCollection_ReadAll_KanbanRequestedSort(t *testing.T) {
	db.LoadAndAssertFixtures(t)
	s := db.NewSession()
	defer s.Close()

	u := &user.User{ID: 1}

	c := &TaskCollection{
		ProjectID:     1,
		ProjectViewID: 4,
		SortBy:        []string{taskPropertyPriority},
		OrderBy:       []string{orderDescending.String()},
	}
	res, _, _, err := c.ReadAll(s, u, "", 0, 50)
	require.NoError(t, err)
	buckets, ok := res.([]*Bucket)
	require.True(t, ok)
	require.NotEmpty(t, buckets)

	total := 0
	for _, bucket := range buckets {
		total += len(bucket.Tasks)
		assertPriorityDescending(t, bucket.Tasks)
	}
	require.NotZero(t, total)
}
