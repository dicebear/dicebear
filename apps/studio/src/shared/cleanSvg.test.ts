import { describe, expect, it } from 'vitest';
import { cleanSvg } from '@shared/cleanSvg';

describe('cleanSvg', () => {
  it('strips metadata, comments and style blocks and keeps the drawing', () => {
    const svg = '<svg><metadata><rdf:RDF>x</rdf:RDF></metadata><!-- a --><style>.a{}</style><path d="M0 0h1"/></svg>';

    expect(cleanSvg(svg)).toBe('<svg><path d="M0 0h1"/></svg>');
  });

  it('strips a block that only forms once another one is cut out', () => {
    expect(cleanSvg('<svg><st<!-- a -->yle>.a{}</style><path/></svg>')).toBe('<svg><path/></svg>');
    expect(cleanSvg('<svg><!-<metadata></metadata>- a --><path/></svg>')).toBe('<svg><path/></svg>');
  });

  it('leaves a drawing without any of it alone', () => {
    const svg = '<svg><g style="opacity:.5"><path d="M0 0h1"/></g></svg>';

    expect(cleanSvg(svg)).toBe(svg);
  });
});
