import type {
  DuplicateMatchDto,
  EventDto,
  EventExtractionDto,
  ExtractTextRequest,
  ExtractUrlRequest,
  ExtractionHistoryQuery,
  PaginationMeta,
  RowValidationError,
  SaveExtractionDraftInput,
} from '@bit-event-hub/shared';
import { apiRequest } from './apiClient';

export interface ExtractionStatusResponse {
  aiConfigured: boolean;
  providerName: string;
  provider?: string;
  primaryModel?: string | null;
  fallbackModels?: string[];
}

export interface ExtractionSubmissionResponse {
  sourceId: string;
  extractions: EventExtractionDto[];
  rowErrors: RowValidationError[];
}

export interface ExtractionHistoryResponse {
  items: EventExtractionDto[];
  pagination: PaginationMeta;
}

export interface ExtractionDetailResponse {
  extraction: EventExtractionDto;
  duplicates: DuplicateMatchDto[];
}

export interface SaveExtractionDraftResponse {
  extraction: EventExtractionDto;
  event: EventDto;
  message: string;
}

export const extractionApi = {
  status() {
    return apiRequest<ExtractionStatusResponse>('/admin/extractions/status');
  },
  submitText(input: ExtractTextRequest) {
    return apiRequest<ExtractionSubmissionResponse>('/admin/extractions/text', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  submitPdf(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest<ExtractionSubmissionResponse>('/admin/extractions/pdf', {
      method: 'POST',
      body: formData,
    });
  },
  submitImage(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest<ExtractionSubmissionResponse>('/admin/extractions/image', {
      method: 'POST',
      body: formData,
    });
  },
  submitUrl(input: ExtractUrlRequest) {
    return apiRequest<ExtractionSubmissionResponse>('/admin/extractions/url', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  submitSpreadsheet(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest<ExtractionSubmissionResponse>('/admin/extractions/spreadsheet', {
      method: 'POST',
      body: formData,
    });
  },
  history(query: Partial<ExtractionHistoryQuery>) {
    const params = new URLSearchParams();
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.search) params.set('search', query.search);
    if (query.sourceType) params.set('sourceType', query.sourceType);
    if (query.status) params.set('status', query.status);
    const qs = params.toString();
    return apiRequest<ExtractionHistoryResponse>(`/admin/extractions${qs ? `?${qs}` : ''}`);
  },
  detail(id: string) {
    return apiRequest<ExtractionDetailResponse>(`/admin/extractions/${encodeURIComponent(id)}`);
  },
  checkDuplicates(
    id: string,
    payload: {
      title?: string | null;
      organiser?: string | null;
      registrationDeadline?: string | null;
      eventStartDate?: string | null;
      registrationUrl?: string | null;
    },
  ) {
    return apiRequest<{ duplicates: DuplicateMatchDto[] }>(
      `/admin/extractions/${encodeURIComponent(id)}/check-duplicates`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },
  saveDraft(id: string, input: SaveExtractionDraftInput) {
    return apiRequest<SaveExtractionDraftResponse>(
      `/admin/extractions/${encodeURIComponent(id)}/save-draft`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },
  discard(id: string) {
    return apiRequest<{ extraction: EventExtractionDto; message: string }>(
      `/admin/extractions/${encodeURIComponent(id)}/discard`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      },
    );
  },
  retry(id: string) {
    return apiRequest<{ extraction: EventExtractionDto }>(
      `/admin/extractions/${encodeURIComponent(id)}/retry`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      },
    );
  },
};
