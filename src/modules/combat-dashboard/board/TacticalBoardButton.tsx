import { FC, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from 'react-oidc-context';
import { useNavigate } from 'react-router-dom';
import GridOnIcon from '@mui/icons-material/GridOn';
import { Button } from '@mui/material';
import { TacticalGame } from '@labcabrera-rmu/rmu-react-shared-lib';
import { fetchTacticalBoardExists } from '../../api/tactical-board';

/**
 * Entry to the visual board of the game (workspace spec 105), which is optional: a table can play with miniatures.
 * "Open board" once the game has one; "Create board" for who manages a game without it. Both go to the board module,
 * which creates it. Nothing is shown while the answer is unknown or when the board API cannot be reached.
 */
const TacticalBoardButton: FC<{ game: TacticalGame }> = ({ game }) => {
  const { t } = useTranslation();
  const auth = useAuth();
  const navigate = useNavigate();
  const [exists, setExists] = useState<boolean>();

  useEffect(() => {
    let current = true;
    setExists(undefined);
    fetchTacticalBoardExists(game.id, auth)
      .then((value) => {
        if (current) setExists(value);
      })
      .catch((error) => console.warn('[tactical] The board of the game could not be checked', error));
    return () => {
      current = false;
    };
    // Only the game decides: the auth object changes with every token renewal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id]);

  if (exists === undefined) return null;
  const canCreate = game.access === 'manage' && game.status !== 'finished';
  if (!exists && !canCreate) return null;

  return (
    <Button variant="outlined" startIcon={<GridOnIcon />} onClick={() => navigate(`/tactical-board/games/${game.id}`)}>
      {exists ? t('tactical-board-open') : t('tactical-board-create')}
    </Button>
  );
};

export default TacticalBoardButton;
