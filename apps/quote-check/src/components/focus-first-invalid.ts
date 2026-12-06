/**
 * After a failed submit, moves focus (and the screen) to the first field with an error, so a
 * problem low on a long phone form is never off-screen. Waits a frame for the errors to render.
 */
export function focusFirstInvalid(form: HTMLFormElement | null): void {
  requestAnimationFrame(() => {
    form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  });
}
