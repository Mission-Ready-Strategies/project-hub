// A key press belongs to something else when it comes with a modifier, was already
// answered, is typed into a field, or goes to an open dialog, menu or list.
export const shortcutTaken = e => e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
  || !!document.querySelector('[role=dialog],[role=alertdialog],[role=menu],[role=listbox]')
