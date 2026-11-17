/** The product name shown in the browser tab after the page title. */
export const APP_TITLE = 'Aspendora Tasks'

export function setTitle(title : undefined | string) {
	document.title = (typeof title === 'undefined' || title === '')
		? APP_TITLE
		: `${title} | ${APP_TITLE}`
}
