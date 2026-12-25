import type { ReactNode } from 'react';

function renderInlineFormatting(line: string, keyPrefix: string): ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong
          key={`${keyPrefix}-b-${i}`}
          className="font-semibold text-[#F2ECE4]"
        >
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={`${keyPrefix}-t-${i}`}>{part}</span>;
  });
}

/**
 * Safe React renderer for short assistant prose (paragraphs, bullet lists, **bold**).
 * Uses zero dangerouslySetInnerHTML / raw HTML injection.
 */
export function SafeReplyText({ text }: { text: string }) {
  const blocks = text
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2.5 text-[15px] leading-[1.65] tracking-[0.005em] text-[#E6DDD1]">
      {blocks.map((block, bIdx) => {
        const lines = block
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        const isList = lines.length > 0 && lines.every((l) => /^[-•*]\s+/.test(l));

        if (isList) {
          return (
            <ul key={`blk-${bIdx}`} className="space-y-1.5 pl-4 list-disc marker:text-[#C69764]">
              {lines.map((line, lIdx) => (
                <li key={`li-${bIdx}-${lIdx}`} className="pl-1">
                  {renderInlineFormatting(
                    line.replace(/^[-•*]\s+/, ''),
                    `${bIdx}-${lIdx}`
                  )}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={`blk-${bIdx}`}>
            {lines.map((line, lIdx) => (
              <span key={`ln-${bIdx}-${lIdx}`}>
                {renderInlineFormatting(line, `${bIdx}-${lIdx}`)}
                {lIdx < lines.length - 1 ? <br /> : null}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
