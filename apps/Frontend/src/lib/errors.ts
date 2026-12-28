// Errors the visitor hit. With an error tracker set up (see the README),
// they are sent there; otherwise they only go to the browser console.
type Reporter = (error: unknown) => void;

let reporter: Reporter = (error) => console.error(error);

export function setErrorReporter(next: Reporter) {
  reporter = next;
}

export function reportError(error: unknown) {
  reporter(error);
}
