import DesignPage from '../../../components/ui/DesignPage';
import './tripOps.css';

export default function OpsPage({ title, pill, count, ...props }) {
  return (
    <DesignPage
      {...props}
      title={
        <>
          {title}
          {pill ? <span className="tops-section-pill">{pill}</span> : null}
        </>
      }
      count={count}
    />
  );
}
