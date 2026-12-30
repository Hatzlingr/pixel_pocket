const MAX_IMPORT_BYTES = 10 * 1024 * 1024;

export async function exportTextFile(options: {
  filename: string;
  content: string;
  mimeType: string;
  dialogTitle: string;
}): Promise<void> {
  const blob = new Blob([options.content], { type: `${options.mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = options.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function pickTextFile(): Promise<{ name: string; content: string } | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json,text/plain';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      if (file.size > MAX_IMPORT_BYTES) {
        reject(new Error('Ukuran file terlalu besar (maksimal 10 MB).'));
        return;
      }
      try {
        const content = await file.text();
        resolve({ name: file.name, content });
      } catch (err) {
        reject(err);
      }
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}
