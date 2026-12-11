export function downloadText(fileName: string, content: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/** Liest die im Dateiauswahl-Feld gewählte Datei als JSON und leert das Feld wieder. */
export async function readJsonFile(event: Event): Promise<unknown | undefined> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return undefined;
  return JSON.parse(await file.text());
}
