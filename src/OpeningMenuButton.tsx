import { OpeningMark } from './OpeningMark';

interface Props {
  onOpen: () => void;
  disabled?: boolean;
  active?: boolean;
}

export const OpeningMenuButton = ({ onOpen, disabled, active }: Props) => (
  <button
    type="button"
    className="opening-menu-button"
    aria-label="Opening topics"
    title="Opening topics"
    aria-pressed={!!active}
    disabled={disabled}
    onClick={onOpen}
  >
    <OpeningMark />
    <span>Openings</span>
  </button>
);
