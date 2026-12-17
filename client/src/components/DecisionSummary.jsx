export default function DecisionSummary({ question, answer, scope, concern }) {
  return <section className="ask" aria-label="Ringkasan keputusan">
    <div className="eyebrow">Pertanyaan utama</div>
    <h2 className="q">{question}</h2>
    <div className="answer">
      <b className="lb">Jawaban singkat{scope ? ' · ' + scope : ''}</b>
      <p>{answer}</p>
      {concern && <p className="decision-concern"><strong>Yang perlu diperhatikan:</strong> {concern}</p>}
    </div>
  </section>;
}
