// Commands are kept out of the displayed text and applied when the line completes.
export function parseDialogueLine(source) {
  const commands = [];
  const text = source.replace(/\{hide:([a-z][a-z0-9_-]*)\}/g, (_, speaker) => {
    commands.push({ type: 'hide', speaker });
    return '';
  });
  return { text, commands };
}
