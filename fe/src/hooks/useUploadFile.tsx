import { api } from "@/lib/axios";
import { DEV_MODE } from "@/lib/devMode";
import { indexTranscription, ragErrorMessage } from "@/lib/ragApi";
import { ChangeEvent, FormEvent, ReactNode, createContext, useContext, useEffect, useRef, useState } from "react";

type Status = 'waiting' | 'uploading' | 'transcribing' | 'completed' | 'failed';
type IndexStatus = 'idle' | 'indexing' | 'indexed';

type UploadResponse = {
  id: string;
  url: string;
};

type TranscriptionResponse = {
  status: 'processing' | 'completed' | 'failed' | string;
  text?: string;
};

type UploadFileContextType = {
  previewUrl?: string;
  selectedFileName: string;
  status: Status;
  statusLabel: string;
  errorMessage: string;
  transcription: string;
  indexStatus: IndexStatus;
  canUpload: boolean;
  canIndex: boolean;
  handleCancelUpload: () => void;
  handleSelectedFile: (event: ChangeEvent<HTMLInputElement>) => void;
  handleDroppedFile: (file: File) => void;
  handleTranscriptionChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
  handleUploadVideo: (event: FormEvent<HTMLFormElement>) => void;
  handleIndex: () => void;
};

const POLL_INTERVAL_MS = 5000;
const POLL_TIMEOUT_MS = 10 * 60 * 1000;
const DEV_SOURCE_ID = 'dev-manual';

const statusLabels: Record<Status, string> = {
  waiting: 'Aguardando',
  uploading: 'Enviando',
  transcribing: 'Transcrevendo',
  completed: 'Concluído',
  failed: 'Falhou',
};

const UploadFileContext = createContext<UploadFileContextType | null>(null);

function isMp3(file: File) {
  return file.name.toLowerCase().endsWith('.mp3');
}

function wait(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function errorText(error: unknown, fallback: string) {
  if (error instanceof Error && error.message && !('isAxiosError' in error)) {
    return error.message;
  }

  return fallback;
}

interface UploadFileProviderProps {
  children: ReactNode;
}

export function UploadFileProvider({ children }: UploadFileProviderProps) {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('waiting');
  const [errorMessage, setErrorMessage] = useState('');
  const [transcription, setTranscription] = useState('');
  const [indexStatus, setIndexStatus] = useState<IndexStatus>('idle');

  const runIdRef = useRef(0);
  const busyRef = useRef(false);
  const transcriptionRef = useRef('');

  useEffect(() => {
    if (!videoFile) {
      setPreviewUrl(undefined);
      return;
    }

    const url = URL.createObjectURL(videoFile);
    setPreviewUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [videoFile]);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
    };
  }, []);

  function changeTranscription(text: string) {
    transcriptionRef.current = text;
    setTranscription(text);
    setIndexStatus((current) => (current === 'indexed' ? 'idle' : current));
  }

  function clearResult() {
    setUploadId(null);
    changeTranscription('');
    setIndexStatus('idle');
  }

  function handleCancelUpload() {
    runIdRef.current += 1;
    busyRef.current = false;
    setVideoFile(null);
    clearResult();
    setStatus('waiting');
    setErrorMessage('');
  }

  function selectVideoFile(selectedFile: File) {
    runIdRef.current += 1;
    busyRef.current = false;
    clearResult();

    if (!isMp3(selectedFile)) {
      setVideoFile(null);
      setStatus('failed');
      setErrorMessage('O arquivo precisa ser .mp3.');
      return;
    }

    setErrorMessage('');
    setStatus('waiting');
    setVideoFile(selectedFile);
  }

  function handleSelectedFile(event: ChangeEvent<HTMLInputElement>) {
    const selectedFile = event.target.files?.[0];
    event.target.value = '';

    if (!selectedFile) {
      return;
    }

    selectVideoFile(selectedFile);
  }

  function handleDroppedFile(file: File) {
    if (status === 'uploading' || status === 'transcribing') {
      return;
    }

    selectVideoFile(file);
  }

  function handleTranscriptionChange(event: ChangeEvent<HTMLTextAreaElement>) {
    changeTranscription(event.target.value);
  }

  async function pollTranscription(id: string, runId: number) {
    const deadline = Date.now() + POLL_TIMEOUT_MS;

    while (runIdRef.current === runId) {
      let data: TranscriptionResponse | null = null;

      try {
        const response = await api.get<TranscriptionResponse>(`/transcriptions/${id}`);
        data = response.data;
      } catch {
        data = null;
      }

      if (runIdRef.current !== runId) {
        return null;
      }

      if (data?.status === 'completed') {
        return data.text ?? '';
      }

      if (data?.status === 'failed') {
        throw new Error('A transcrição falhou.');
      }

      const remaining = deadline - Date.now();

      if (remaining <= 0) {
        throw new Error(
          data
            ? 'A transcrição excedeu 10 minutos.'
            : 'Não foi possível consultar a transcrição.'
        );
      }

      await wait(Math.min(POLL_INTERVAL_MS, remaining));
    }

    return null;
  }

  async function handleUploadVideo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busyRef.current) {
      return;
    }

    if (!videoFile || !isMp3(videoFile)) {
      setVideoFile(null);
      setStatus('failed');
      setErrorMessage('O arquivo precisa ser .mp3.');
      return;
    }

    const runId = ++runIdRef.current;
    const file = videoFile;
    busyRef.current = true;
    clearResult();
    setErrorMessage('');
    setStatus('uploading');

    try {
      const { data } = await api.post<UploadResponse>('/uploads');

      if (runIdRef.current !== runId) {
        return;
      }

      const putResponse = await fetch(data.url, {
        method: 'PUT',
        headers: {
          'Content-Type': 'audio/mpeg',
        },
        body: file,
      });

      if (runIdRef.current !== runId) {
        return;
      }

      if (!putResponse.ok) {
        throw new Error('Não foi possível enviar o vídeo.');
      }

      setUploadId(data.id);
      setStatus('transcribing');

      const text = await pollTranscription(data.id, runId);

      if (text === null || runIdRef.current !== runId) {
        return;
      }

      changeTranscription(text);
      setStatus('completed');
    } catch (error) {
      if (runIdRef.current !== runId) {
        return;
      }

      setStatus('failed');
      setErrorMessage(errorText(error, 'Não foi possível enviar o vídeo.'));
    } finally {
      if (runIdRef.current === runId) {
        busyRef.current = false;
      }
    }
  }

  async function handleIndex() {
    const hasText = Boolean(transcription.trim());

    if (indexStatus === 'indexing' || !hasText) {
      return;
    }

    if (!DEV_MODE && (status !== 'completed' || !uploadId)) {
      return;
    }

    const sourceId = uploadId ?? DEV_SOURCE_ID;
    const text = transcription;
    const runId = runIdRef.current;
    setIndexStatus('indexing');
    setErrorMessage('');

    try {
      await indexTranscription({ sourceId, text });

      if (runIdRef.current !== runId) {
        return;
      }

      setIndexStatus(transcriptionRef.current === text ? 'indexed' : 'idle');
    } catch (error) {
      if (runIdRef.current !== runId) {
        return;
      }

      setIndexStatus('idle');
      setErrorMessage(ragErrorMessage(error, 'Não foi possível indexar a transcrição.'));
    }
  }

  const canUpload = Boolean(videoFile) && (status === 'waiting' || status === 'failed');
  const canIndex = DEV_MODE
    ? Boolean(transcription.trim()) && indexStatus !== 'indexing'
    : status === 'completed' &&
      Boolean(transcription.trim()) &&
      indexStatus !== 'indexing' &&
      Boolean(uploadId);

  return (
    <UploadFileContext.Provider value={{
      previewUrl,
      selectedFileName: videoFile?.name ?? '',
      status,
      statusLabel: statusLabels[status],
      errorMessage,
      transcription,
      indexStatus,
      canUpload,
      canIndex,
      handleCancelUpload,
      handleSelectedFile,
      handleDroppedFile,
      handleTranscriptionChange,
      handleUploadVideo,
      handleIndex,
    }}>
      {children}
    </UploadFileContext.Provider>
  );
}

export default function useUploadFile() {
  const context = useContext(UploadFileContext);

  if (!context) {
    throw new Error('useUploadFile must be used within UploadFileProvider');
  }

  return context;
}
