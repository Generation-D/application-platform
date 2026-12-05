import { SAVE_FAILED_MESSAGE } from "@/actions/answers/saveErrors";

export class UserFacingError extends Error {}

export function alertSaveFailed(error: unknown) {
  console.error(error);
  alert(error instanceof UserFacingError ? error.message : SAVE_FAILED_MESSAGE);
}

export function withSaveFeedback(promise: Promise<unknown>): Promise<boolean> {
  return promise.then(
    () => true,
    (error) => {
      alertSaveFailed(error);
      return false;
    },
  );
}
