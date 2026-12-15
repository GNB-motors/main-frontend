import apiClient from '../../utils/axiosConfig';
import { wheelseyeRows } from './wheelseyeAccountsModel.js';

/** GET api/extension/wheelseye/accounts → every WheelsEye account of the org (array). */
export async function fetchWheelseyeAccounts(signal) {
  const res = await apiClient.get('/api/extension/wheelseye/accounts', { signal });
  return wheelseyeRows(res.data);
}
