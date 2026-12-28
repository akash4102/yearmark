import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  RotateCcw,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import Modal from './Modal.jsx';
import GoalIcon from './Icon.jsx';
import {
  CADENCES,
  CATEGORY_LIST,
  ICON_OPTIONS,
  TEMPLATES,
  UNIT_SUGGESTIONS,
  cadenceMeta,
  categoryMeta,
  resolveTemplate,
  suggestQuickAmount,
  templateSummary,
} from '../data.js';
import { formatDate, yearEnd, yearStart } from '../lib/dates.js';
import { formatValue, inputNumber } from '../lib/format.js';

function buildInitialValues(goal, preset, defaultYear) {
  if (goal) {
    const auto = suggestQuickAmount({
      targetValue: goal.targetValue,
      cadence: goal.cadence,
      startDate: goal.startDate,
      endDate: goal.endDate,
    });
    return {
      title: goal.title,
      description: goal.description || '',
      category: goal.category,
      icon: goal.icon,
      mode: goal.mode,
      targetValue: inputNumber(goal.targetValue),
      unit: goal.unit,
      cadence: goal.cadence,
      year: goal.year,
      startDate: goal.startDate,
      endDate: goal.endDate,
      quickAmount: inputNumber(goal.quickAmount),
      quickTouched: Math.abs(goal.quickAmount - auto) > 0.005,
    };
  }

  const base = {
    title: '',
    description: '',
    category: 'health',
    icon: 'heart',
    mode: 'build',
    targetValue: '',
    unit: '',
    cadence: 'daily',
    year: defaultYear,
    startDate: yearStart(defaultYear),
    endDate: yearEnd(defaultYear),
    quickAmount: '',
    quickTouched: false,
  };

  if (preset) {
    const resolved = resolveTemplate(preset, defaultYear);
    return {
      ...base,
      title: resolved.title,
      description: resolved.description || '',
      category: resolved.category,
      icon: resolved.icon,
      mode: resolved.mode,
      targetValue: inputNumber(resolved.targetValue),
      unit: resolved.unit,
      cadence: resolved.cadence,
      quickAmount:
        resolved.quickAmount !== null && resolved.quickAmount !== undefined
          ? inputNumber(resolved.quickAmount)
          : '',
      quickTouched: resolved.quickAmount !== null && resolved.quickAmount !== undefined,
    };
  }

  return base;
}

export default function GoalFormModal({
  goal = null,
  preset = null,
  defaultYear,
  years,
  onClose,
  onSubmit,
}) {
  const isEdit = Boolean(goal);
  const [values, setValues] = useState(() => buildInitialValues(goal, preset, defaultYear));
  const [templateId, setTemplateId] = useState(preset?.id || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const autoQuick = useMemo(
    () =>
      suggestQuickAmount({
        targetValue: values.targetValue,
        cadence: values.cadence,
        startDate: values.startDate,
        endDate: values.endDate,
      }),
    [values.targetValue, values.cadence, values.startDate, values.endDate],
  );

  const quickNumber = values.quickTouched ? Number(values.quickAmount) : autoQuick;
  const quickDisplay = values.quickTouched
    ? values.quickAmount
    : autoQuick > 0
      ? inputNumber(autoQuick)
      : '';

  const update = (field, value) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setTemplateId('');
  };

  const updateQuick = (value) => {
    setValues((previous) => ({ ...previous, quickAmount: value, quickTouched: true }));
    setTemplateId('');
  };

  const resetQuickToAuto = () => {
    setValues((previous) => ({ ...previous, quickAmount: '', quickTouched: false }));
  };

  const handleYearChange = (newYear) => {
    setValues((previous) => ({
      ...previous,
      year: newYear,
      startDate: yearStart(newYear),
      endDate: yearEnd(newYear),
    }));
  };

  const applyTemplate = (template) => {
    const resolved = resolveTemplate(template, values.year);
    const hasExplicitQuick =
      resolved.quickAmount !== null && resolved.quickAmount !== undefined;
    setValues((previous) => ({
      ...previous,
      title: resolved.title,
      description: resolved.description || '',
      category: resolved.category,
      icon: resolved.icon,
      mode: resolved.mode,
      targetValue: inputNumber(resolved.targetValue),
      unit: resolved.unit,
      cadence: resolved.cadence,
      quickAmount: hasExplicitQuick ? inputNumber(resolved.quickAmount) : '',
      quickTouched: hasExplicitQuick,
    }));
    setTemplateId(template.id);
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const title = values.title.trim();
    const target = Number(values.targetValue);
    const unit = values.unit.trim();
    const quick = values.quickTouched ? Number(values.quickAmount) : autoQuick;
    const year = Number(values.year);

    if (!title) {
      setError('Give your goal a short, clear title.');
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      setError('Enter a target greater than zero.');
      return;
    }
    if (!unit) {
      setError('Add a unit — for example L, pages, days or ₹.');
      return;
    }
    if (values.startDate > values.endDate) {
      setError('The start date must be on or before the end date.');
      return;
    }
    if (
      !values.startDate.startsWith(`${year}-`) ||
      !values.endDate.startsWith(`${year}-`)
    ) {
      setError(`Keep both the start and end dates inside ${year}.`);
      return;
    }
    if (!Number.isFinite(quick) || quick <= 0) {
      setError('Quick-log amount must be greater than zero.');
      return;
    }
    if (quick > target + 1e-9) {
      setError('Quick-log amount cannot be more than the target. Lower it or reset it to auto.');
      return;
    }

    const payload = {
      year,
      title,
      description: values.description.trim(),
      category: values.category,
      icon: values.icon,
      mode: values.mode,
      targetValue: target,
      unit,
      cadence: values.cadence,
      quickAmount: quick,
      startDate: values.startDate,
      endDate: values.endDate,
    };

    setSaving(true);
    try {
      await onSubmit(payload);
    } catch (submitError) {
      setError(submitError.message || 'Could not save the goal. Please try again.');
      setSaving(false);
    }
  };

  const cat = categoryMeta(values.category);
  const targetNumber = Number(values.targetValue);
  const hasTarget = Number.isFinite(targetNumber) && targetNumber > 0;
  const previewUnit = values.unit.trim() || 'units';
  const targetYear = Number(values.year);
  const minDate = yearStart(targetYear);
  const maxDate = yearEnd(targetYear);
  const per = cadenceMeta(values.cadence).per;
  const isReduce = values.mode === 'reduce';

  return (
    <Modal onClose={onClose} size="lg" labelledBy="goal-form-title">
      <div className="modal-header">
        <div>
          <span className="eyebrow">{isEdit ? 'Edit goal' : 'New goal'}</span>
          <h2 id="goal-form-title">
            {isEdit ? 'Shape your goal' : 'What do you want to achieve?'}
          </h2>
        </div>
        <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close">
          <X size={19} />
        </button>
      </div>

      <form className="goal-form" onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          {!isEdit && (
            <section className="template-section" aria-label="Goal templates">
              <div className="template-heading">
                <span className="field-label">Start from a template</span>
                <span className="field-hint">Optional — pick one to prefill the form, then adjust anything.</span>
              </div>
              <div className="template-strip">
                {TEMPLATES.map((template) => {
                  const meta = categoryMeta(template.category);
                  const selected = templateId === template.id;
                  return (
                    <button
                      key={template.id}
                      type="button"
                      className={`template-card${selected ? ' is-selected' : ''}`}
                      onClick={() => applyTemplate(template)}
                      aria-pressed={selected}
                    >
                      <span
                        className="template-card-icon"
                        style={{ '--cat': meta.color, '--cat-soft': meta.soft }}
                      >
                        <GoalIcon name={template.icon} size={17} />
                      </span>
                      <span className="template-card-body">
                        <span className="template-card-cat">{meta.label}</span>
                        <strong>{template.title}</strong>
                        <small>{templateSummary(template, targetYear)}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <div className="field">
            <label className="field-label" htmlFor="goal-title">
              Goal title
            </label>
            <input
              id="goal-title"
              className="input input-lg"
              type="text"
              value={values.title}
              onChange={(event) => update('title', event.target.value)}
              placeholder="e.g. Drink 4L water daily"
              maxLength={120}
              autoFocus={!preset}
              autoComplete="off"
            />
          </div>

          <div className="field">
            <span className="field-label">Life area</span>
            <div className="category-picker" role="group" aria-label="Life area">
              {CATEGORY_LIST.map((category) => {
                const selected = values.category === category.key;
                return (
                  <button
                    key={category.key}
                    type="button"
                    className={`category-choice${selected ? ' is-selected' : ''}`}
                    style={{ '--cat': category.color, '--cat-soft': category.soft }}
                    onClick={() => update('category', category.key)}
                    aria-pressed={selected}
                  >
                    <GoalIcon name={category.icon} size={15} />
                    {category.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field">
            <span className="field-label">Pick an icon</span>
            <div className="icon-picker" role="group" aria-label="Goal icon">
              {ICON_OPTIONS.map((option) => {
                const selected = values.icon === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    className={`icon-choice${selected ? ' is-selected' : ''}`}
                    style={{ '--cat': cat.color, '--cat-soft': cat.soft }}
                    onClick={() => update('icon', option.key)}
                    title={option.label}
                    aria-label={option.label}
                    aria-pressed={selected}
                  >
                    <GoalIcon name={option.key} size={17} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field">
            <span className="field-label">How does progress work?</span>
            <div className="mode-picker" role="group" aria-label="Progress mode">
              <button
                type="button"
                className={`mode-option${values.mode === 'build' ? ' is-selected' : ''}`}
                onClick={() => update('mode', 'build')}
                aria-pressed={values.mode === 'build'}
              >
                <span className="mode-icon"><TrendingUp size={18} /></span>
                <span className="mode-copy">
                  <strong>Build up</strong>
                  <small>Each log adds progress — savings, pages read, gym days.</small>
                </span>
              </button>
              <button
                type="button"
                className={`mode-option${values.mode === 'reduce' ? ' is-selected' : ''}`}
                onClick={() => update('mode', 'reduce')}
                aria-pressed={values.mode === 'reduce'}
              >
                <span className="mode-icon"><TrendingDown size={18} /></span>
                <span className="mode-copy">
                  <strong>Pay down</strong>
                  <small>Each log lowers what is left — an EMI, loan or debt.</small>
                </span>
              </button>
            </div>
          </div>

          <div className="field-row field-row-3">
            <div className="field">
              <label className="field-label" htmlFor="goal-year">
                Year
              </label>
              <select
                id="goal-year"
                className="input select"
                value={values.year}
                onChange={(event) => handleYearChange(Number(event.target.value))}
              >
                {years.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="goal-start">
                Starts
              </label>
              <input
                id="goal-start"
                className="input"
                type="date"
                value={values.startDate}
                min={minDate}
                max={maxDate}
                onChange={(event) => update('startDate', event.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="goal-end">
                Ends
              </label>
              <input
                id="goal-end"
                className="input"
                type="date"
                value={values.endDate}
                min={minDate}
                max={maxDate}
                onChange={(event) => update('endDate', event.target.value)}
              />
            </div>
          </div>

          <div className="field-row field-row-3">
            <div className="field">
              <label className="field-label" htmlFor="goal-target">
                {isReduce ? 'Total to pay down' : 'Target to reach'}
              </label>
              <input
                id="goal-target"
                className="input"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={values.targetValue}
                onChange={(event) => update('targetValue', event.target.value)}
                placeholder={isReduce ? '120000' : '1000'}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="goal-unit">
                Unit
              </label>
              <input
                id="goal-unit"
                className="input"
                type="text"
                value={values.unit}
                onChange={(event) => update('unit', event.target.value)}
                placeholder="L, pages, ₹…"
                list="unit-suggestions"
                maxLength={16}
                autoComplete="off"
              />
              <datalist id="unit-suggestions">
                {UNIT_SUGGESTIONS.map((unit) => (
                  <option key={unit} value={unit} />
                ))}
              </datalist>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="goal-cadence">
                Check-in rhythm
              </label>
              <select
                id="goal-cadence"
                className="input select"
                value={values.cadence}
                onChange={(event) => update('cadence', event.target.value)}
              >
                {CADENCES.map((cadence) => (
                  <option key={cadence.key} value={cadence.key}>
                    {cadence.label} — {cadence.per}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="quick-setting">
            <div className="quick-setting-copy">
              <label className="field-label" htmlFor="goal-quick">
                Quick-log amount
              </label>
              <span className="field-hint">
                The one-tap amount on your goal card. Leave it on auto or set your own.
              </span>
            </div>
            <div className="quick-setting-control">
              <div className="quick-input-wrap">
                <input
                  id="goal-quick"
                  className="input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={quickDisplay}
                  onChange={(event) => updateQuick(event.target.value)}
                />
                <span className="input-unit">{values.unit.trim() || 'unit'}</span>
              </div>
              {values.quickTouched ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm quick-reset"
                  onClick={resetQuickToAuto}
                  title="Use the automatic amount"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  Auto
                </button>
              ) : (
                <span className="auto-badge">Auto</span>
              )}
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="goal-description">
              Note to yourself <span className="optional">optional</span>
            </label>
            <textarea
              id="goal-description"
              className="input textarea"
              rows={2}
              value={values.description}
              onChange={(event) => update('description', event.target.value)}
              placeholder="Why this matters, or how you'll make it happen."
              maxLength={600}
            />
          </div>

          <div className="form-preview" aria-live="polite">
            <span
              className="form-preview-icon"
              style={{ '--cat': cat.color, '--cat-soft': cat.soft }}
            >
              <GoalIcon name={values.icon} size={20} />
            </span>
            <div className="form-preview-copy">
              <p>
                {isReduce ? 'Pay down ' : 'Build up to '}
                <strong>{hasTarget ? formatValue(targetNumber, previewUnit) : 'your target'}</strong>
                {values.endDate ? (
                  <>
                    {' '}by <strong>{formatDate(values.endDate)}</strong>
                  </>
                ) : null}
                .
              </p>
              {hasTarget && (
                <p className="form-preview-sub">
                  {values.cadence === 'flexible'
                    ? 'No fixed schedule — log progress whenever it happens. '
                    : `A steady pace is ${formatValue(autoQuick, previewUnit)} ${per}. `}
                  One tap logs <strong>{formatValue(quickNumber > 0 ? quickNumber : 0, previewUnit)}</strong>.
                  {isReduce ? ' Each payment lowers what is left.' : ' Each log adds to your progress.'}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          {error && (
            <div className="form-error" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
          <div className="modal-footer-row">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving && <Loader2 size={16} className="spin" aria-hidden="true" />}
              {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create goal'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
