import { faArrowTrendDown, faArrowTrendUp, faCheck, faCircle, faRoadBarrier, faTimes } from '@fortawesome/free-solid-svg-icons';

const icons = {
  available: faCheck,
  unavailable: faTimes,
  maintenance: faRoadBarrier,
  complete: faCircle,
  long: faArrowTrendUp,
  short: faArrowTrendDown,
};

// Keep the original Font Awesome geometry in the server HTML, once per icon.
export default function StatusIconSprite() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      {Object.entries(icons).map(([id, { icon }]) => {
        const [width, height, , , path] = icon;
        return (
          <symbol overflow="visible" key={id} id={`status-${id}`} viewBox={`0 0 ${width} ${height}`}>
            <path fill="currentColor" d={Array.isArray(path) ? path.join(' ') : path} />
          </symbol>
        );
      })}
    </svg>
  );
}
