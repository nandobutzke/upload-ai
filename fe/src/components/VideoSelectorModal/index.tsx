import { DragEvent, useState } from "react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "../shadcn/ui/Dialog";

import { FileVideo } from "lucide-react";
import useUploadFile from "@/hooks/useUploadFile";
import { Button } from "../shadcn/ui/Button";
import { cn } from "@/lib/utils";

function pickMp4(files: FileList | null | undefined) {
  if (!files?.length) {
    return null;
  }

  return Array.from(files).find((file) => file.name.toLowerCase().endsWith(".mp4")) ?? null;
}

export function VideoSelectorModal() {
  const { previewUrl, handleSelectedFile, handleDroppedFile, status } = useUploadFile();
  const isBusy = status === "uploading" || status === "transcribing";
  const [isDragging, setIsDragging] = useState(false);

  function handleDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();

    if (isBusy) {
      return;
    }

    setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);

    if (isBusy) {
      return;
    }

    const file = pickMp4(event.dataTransfer.files);

    if (file) {
      handleDroppedFile(file);
    }
  }

  const dropZoneClass = cn(
    "relative w-full border flex rounded-md aspect-video cursor-pointer border-dashed text-sm flex-col gap-2 items-center justify-center text-muted-foreground hover:bg-primary/5",
    isDragging && !isBusy && "border-primary bg-primary/5",
    isBusy && "pointer-events-none opacity-60"
  );

  return (
    <Dialog>
      <DialogTrigger asChild>
        <label
          className={dropZoneClass}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {previewUrl ? (
            <video src={previewUrl} muted playsInline preload="metadata" className="pointer-events-none absolute inset-0 w-full h-full object-cover" />
          ) : (
            <>
              <FileVideo className="w-4 h-4" />
              Selecione ou arraste um MP4
            </>
          )}
        </label>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[700px]">
        <DialogHeader>
          <DialogTitle>Selecione um vídeo</DialogTitle>
          <DialogDescription>
            Escolha ou arraste um arquivo .mp4. A prévia usa o arquivo neste computador.
          </DialogDescription>
        </DialogHeader>

        <label
          htmlFor="video"
          className={cn(dropZoneClass, "text-lg")}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {previewUrl ? (
            <video src={previewUrl} muted playsInline preload="metadata" className="pointer-events-none absolute inset-0 w-full h-full object-cover" />
          ) : (
            <>
              <FileVideo className="w-4 h-4" />
              Selecione ou arraste um MP4
            </>
          )}
        </label>

        <input
          type="file"
          id="video"
          accept=".mp4,video/mp4"
          className="sr-only"
          onChange={handleSelectedFile}
          disabled={isBusy}
        />

        <DialogFooter className="self-end">
          <DialogClose asChild>
            <Button type="button">Usar este vídeo</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
