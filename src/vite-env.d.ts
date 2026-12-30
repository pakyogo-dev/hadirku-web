/// <reference types="vite/client" />

declare module 'jsbarcode' {
  interface JsBarcodeOptions {
    format?: string;
    width?: number;
    height?: number;
    displayValue?: boolean;
    fontSize?: number;
    margin?: number;
    background?: string;
    lineColor?: string;
    font?: string;
  }
  function JsBarcode(
    element: HTMLElement | SVGElement | HTMLCanvasElement | string,
    data: string,
    options?: JsBarcodeOptions
  ): void;
  export default JsBarcode;
}
