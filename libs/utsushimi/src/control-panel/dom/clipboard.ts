import { Effect, pipe } from "effect";

const copy = Effect.fn(function* copy(
  text: string,
  done: (copied: boolean) => void,
): Effect.fn.Return<void> {
  done(false);
  const copied = yield* pipe(
    Effect.tryPromise({ try: () => navigator.clipboard.writeText(text), catch: String }),
    Effect.isSuccess,
  );
  done(copied);
});

/** @hime5 utsushimi.clipboard.clipboard */
export const Clipboard = { copy };
