export const ACCEPT = ".pdf,.jpg,.jpeg,.png,.xlsx,.docx,.zip";

type Signed = { url: string; contentType: string; ticket: string };

/** Sign, send straight to storage with progress, then confirm. */
export async function uploadFile(
  file: File,
  steps: {
    sign: (info: { name: string; size: number }) => Promise<Signed>;
    complete: (ticket: string) => Promise<unknown>;
    onProgress: (percent: number) => void;
  },
) {
  const signed = await steps.sign({ name: file.name, size: file.size });
  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", signed.url);
    request.setRequestHeader("Content-Type", signed.contentType);
    request.upload.onprogress = (e) => {
      if (e.lengthComputable) steps.onProgress(Math.round((e.loaded / e.total) * 100));
    };
    const failed = () => reject(new Error("Upload failed. Check your connection and retry."));
    request.onload = () => (request.status < 300 ? resolve() : failed());
    request.onerror = failed;
    request.send(file);
  });
  await steps.complete(signed.ticket);
}
