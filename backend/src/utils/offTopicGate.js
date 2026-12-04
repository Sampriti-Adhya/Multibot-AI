// Streaming problem: the assistant signals "this question is off-topic" by starting its reply
// with a marker like [[OFF_TOPIC]]. But when the reply arrives piece by piece, we must not
// show the user "[[OFF" before we know it is the marker.
//
// The gate holds back the first few characters until it can decide:
//   - it starts with the marker  -> blocked: show nothing, the caller shows a refusal instead
//   - it clearly is normal text  -> pass: release what was held back, then let everything through
//
// Usage:
//   const gate = createOffTopicGate("[[OFF_TOPIC]]");
//   for each piece: const out = gate.push(piece);   // "" while undecided or blocked
//   at the end:     const rest = gate.end();
//   gate.blocked tells you whether the reply was the marker.
export function createOffTopicGate(marker) {
  let state = "undecided";
  let buffer = "";

  return {
    get blocked() {
      return state === "blocked";
    },

    push(piece) {
      if (state === "pass") return piece;
      if (state === "blocked") return "";

      buffer += piece;
      const text = buffer.trimStart();

      if (text.startsWith(marker)) {
        state = "blocked";
        buffer = "";
        return "";
      }

      // Still a possible beginning of the marker (or only whitespace so far): keep waiting.
      if (text.length < marker.length && marker.startsWith(text)) return "";

      state = "pass";
      const released = buffer;
      buffer = "";
      return released;
    },

    // Call once the stream finished, to release anything still held back.
    end() {
      if (state !== "undecided") return "";
      state = "pass";
      const released = buffer;
      buffer = "";
      return released;
    },
  };
}
