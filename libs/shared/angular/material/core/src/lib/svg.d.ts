// SVG files are imported as their markup, using `with { loader: 'text' }`.
declare module '*.svg' {
  const content: string;
  export default content;
}
