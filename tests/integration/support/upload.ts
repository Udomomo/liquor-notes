import { Blob as NodeBlob, File as NodeFile } from 'node:buffer';
import { vi } from 'vitest';

// 画像を選んで送信するテストで使う。元に戻すときは vi.unstubAllGlobals() を呼ぶ。
//
// jsdom 環境ではグローバルの File などが jsdom のものに置き換わるが、Node.js の fetch や
// formData() はこれらを扱えず、画像の送受信に失敗する。そのため Node.js のものに戻す。
export const setupNodeFile = async () => {
  const JsdomFormData = FormData;
  // Node.js の FormData は直接参照できないため、Response から得る
  const NodeFormData = (await new Response(new URLSearchParams()).formData())
    .constructor as typeof FormData;

  vi.stubGlobal('Blob', NodeBlob);
  vi.stubGlobal('File', NodeFile);
  // フォーム要素の読み取りは jsdom の FormData にしかできない
  vi.stubGlobal('FormData', function (form?: HTMLFormElement) {
    return form ? new JsdomFormData(form) : new NodeFormData();
  });
};
