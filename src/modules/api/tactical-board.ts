import { AuthContextProps } from 'react-oidc-context';
import { callApi } from '@labcabrera-rmu/rmu-react-shared-lib';

const apiTacticalBoardUrl = process.env.RMU_API_TACTICAL_BOARD_URI;

/**
 * Whether the game already has a board (workspace spec 105): rmu-api-tactical-board answers the layout it stores, or
 * the one it proposes with `version` 0 for a game that never had one.
 */
export async function fetchTacticalBoardExists(gameId: string, auth: AuthContextProps): Promise<boolean> {
  if (!apiTacticalBoardUrl) throw new Error('RMU_API_TACTICAL_BOARD_URI is not configured');
  const response: { board: { version: number } } = await callApi(
    auth,
    `${apiTacticalBoardUrl}/tactical-boards/${encodeURIComponent(gameId)}`
  );
  return response.board.version > 0;
}
