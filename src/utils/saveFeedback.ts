import { SAVE_FAILED_MESSAGE } from "@/actions/answers/saveErrors";

export class UserFacingError extends Error {}

export function alertSaveFailed(error: unknown) {
  console.error(error);
  alert(error instanceof UserFacingError ? error.message : SAVE_FAILED_MESSAGE);
}

export function createOptimisticSave<T>(initial: T) {
  let saved = initial;
  let current = initial;
  let latest = 0;
  return {
    setSaved(value: T) {
      saved = value;
      current = value;
    },
    getCurrent() {
      return current;
    },
    async save(
      value: T,
      show: (value: T) => void,
      persist: () => Promise<unknown>,
    ) {
      const attempt = ++latest;
      current = value;
      show(value);
      if (await withSaveFeedback(persist())) {
        saved = value;
      } else if (attempt === latest) {
        current = saved;
        show(saved);
      }
    },
  };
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
