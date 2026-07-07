export type ExtractionIntent = 'sales' | 'issue' | 'mixed' | 'unknown';

export type IssueTypeValue = 'GAS' | 'BAHAN' | 'QRIS' | 'LAINNYA';

export interface SalesExtraction {
    reportDate?: string;
    qrisAmount?: number;
    cashAmount?: number;
    totalRevenue?: number;
}

export interface IssueExtraction {
    issueType?: IssueTypeValue;
    description?: string;
    imageProofUrl?: string;
}

export interface AiExtractionResult {
    intent: ExtractionIntent;
    confidenceScore: number;
    requiresReview: boolean;
    sales?: SalesExtraction;
    issue?: IssueExtraction;
}
