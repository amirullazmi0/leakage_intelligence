import { AiProcessingService } from './ai-processing.service';

describe('AiProcessingService', () => {
    let service: AiProcessingService;

    beforeEach(() => {
        service = new AiProcessingService();
    });

    it('extracts sales data from a plain-text message', async () => {
        const result = await service.extract({
            id: 'raw-1',
            messageText: 'Pemasukan hari ini: QRIS 100rb, cash 50rb',
            imageUrl: null,
            createdAt: new Date('2026-07-07T10:00:00.000Z'),
        });

        expect(result.intent).toBe('sales');
        expect(result.sales).toEqual({
            reportDate: '2026-07-07',
            qrisAmount: 100000,
            cashAmount: 50000,
            totalRevenue: 150000,
        });
        expect(result.requiresReview).toBe(false);
    });

    it('extracts issues from operational messages', async () => {
        const result = await service.extract({
            id: 'raw-2',
            messageText: 'QRIS rusak dan barcode buram sejak pagi',
            imageUrl: 'https://example.com/qris.jpg',
            createdAt: new Date('2026-07-07T10:00:00.000Z'),
        });

        expect(result.intent).toBe('issue');
        expect(result.issue).toMatchObject({
            issueType: 'QRIS',
            description: 'QRIS rusak dan barcode buram sejak pagi',
            imageProofUrl: 'https://example.com/qris.jpg',
        });
    });
});
