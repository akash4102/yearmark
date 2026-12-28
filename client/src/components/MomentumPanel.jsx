import MomentumChart from './MomentumChart.jsx';

export default function MomentumPanel({
  title = 'Momentum',
  subtitle = 'Your actual progress against the steady pace needed to finish.',
  data,
  height = 280,
}) {
  return (
    <section className="panel chart-panel">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <div className="chart-legend" aria-label="Chart legend">
          <span><i className="legend-dot expected" />Expected pace</span>
          <span><i className="legend-dot actual" />Your progress</span>
        </div>
      </div>
      <MomentumChart data={data} height={height} />
    </section>
  );
}
