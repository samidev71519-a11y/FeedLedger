import type { NextApiRequest, NextApiResponse } from 'next';
import { handleLedgerRequest } from '@feedledger/api/http';

export const config = {
  api: { bodyParser: false, externalResolver: true },
};

export default async function ledgerApi(req: NextApiRequest, res: NextApiResponse) {
  await handleLedgerRequest(req, res);
}
