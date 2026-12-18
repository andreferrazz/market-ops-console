"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useId, type ReactNode } from "react";
import { useFieldArray, useForm, useWatch, type Control } from "react-hook-form";
import { evaluateRule } from "@/lib/alerts/evaluate";
import {
  alertRuleSchema,
  CHANNELS,
  DEFAULT_RULE,
  MAX_CONDITIONS,
  METRIC_LABEL,
  METRICS,
  OPERATOR_LABEL,
  OPERATORS,
  SCOPE_TYPES,
  SEVERITIES,
  type AlertRuleInput,
} from "@/lib/alerts/schema";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { formatPeriod } from "@/lib/format";
import { KPI } from "@/lib/kpi";
import { SaveError, useSaveRule } from "./alerts-api";

const control =
  "border-line-strong bg-surface aria-invalid:border-below h-10 w-full rounded-(--radius-control) border px-2.5 aria-invalid:border-2";
const labelText = "text-ink-soft text-[13px] font-semibold";

/** A label, its control and its error, tied together for assistive technology. */
function Field({
  label,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  children: (props: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby"?: string;
  }) => ReactNode;
}) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className={`flex flex-col gap-1 ${className ?? ""}`}>
      <label htmlFor={id} className={labelText}>
        {label}
      </label>
      {children({
        id,
        "aria-invalid": Boolean(error),
        "aria-describedby": describedBy || undefined,
      })}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-muted text-xs">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-below-strong text-[13px] font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

/** Which markets the rule would flag right now, updated as the form changes. */
function Preview({ control: formControl }: { control: Control<AlertRuleInput> }) {
  const index = useDatasetIndex();
  const { latestPeriod, currency } = index.dataset.meta;
  const rule = useWatch({ control: formControl });
  const conditions = (rule.conditions ?? []).flatMap((c) => {
    const complete =
      c.metric !== undefined &&
      c.operator !== undefined &&
      Number.isFinite(c.value) &&
      (c.operator !== "between" ||
        (Number.isFinite(c.valueTo) && Number(c.valueTo) > Number(c.value)));
    return complete
      ? [{ metric: c.metric!, operator: c.operator!, value: Number(c.value), valueTo: c.valueTo }]
      : [];
  });
  const ready = conditions.length > 0 && conditions.length === (rule.conditions ?? []).length;
  const result = ready
    ? evaluateRule(
        index,
        {
          scopeType: rule.scopeType ?? "portfolio",
          scopeId: rule.scopeId ?? "",
          match: rule.match ?? "all",
          conditions,
        },
        latestPeriod,
      )
    : null;

  return (
    <section
      aria-labelledby="preview-heading"
      className="border-ink bg-surface rounded-(--radius-card) border"
    >
      <h2
        id="preview-heading"
        className="bg-ink text-surface rounded-t-[9px] px-3 py-1.5 text-[11px] font-bold tracking-wider uppercase"
      >
        Live preview · {formatPeriod(latestPeriod, "full")} data
      </h2>
      <div aria-live="polite" className="flex flex-col gap-2 p-3">
        {!result ? (
          <p className="text-muted">
            Complete the scope and conditions to see what this rule would flag.
          </p>
        ) : (
          <>
            <p className="font-semibold">
              {result.flagged.length === 0
                ? `Would flag none of ${result.checked} markets`
                : `Would flag ${result.flagged.length} of ${result.checked} markets`}
            </p>
            {result.flagged.length > 0 && (
              <ul className="flex flex-col gap-1 text-[13px]">
                {result.flagged.map((figures) => (
                  <li key={figures.market.id}>
                    <span className="font-semibold">{figures.market.name}</span>
                    <span className="text-ink-soft tabular-nums">
                      {" · "}
                      {[...new Set(conditions.map((c) => c.metric))]
                        .map((metric) =>
                          KPI[metric].describe(KPI[metric].valueOf(figures), currency),
                        )
                        .join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {result.flagged.length === result.checked && result.checked > 1 && (
              <p className="text-caution-strong text-[13px] font-medium">
                This matches every market in scope. It may be too broad to be useful.
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export function RuleForm() {
  const index = useDatasetIndex();
  const save = useSaveRule();
  const {
    register,
    control: formControl,
    handleSubmit,
    reset,
    setError,
    setFocus,
    setValue,
    formState: { errors, submitCount, isValid },
  } = useForm<AlertRuleInput>({
    resolver: zodResolver(alertRuleSchema),
    defaultValues: DEFAULT_RULE,
    // Stay quiet until a field is left, then correct as the user types.
    mode: "onTouched",
  });
  const { fields, append, remove } = useFieldArray({ control: formControl, name: "conditions" });
  const scopeType = useWatch({ control: formControl, name: "scopeType" });
  const channel = useWatch({ control: formControl, name: "channel" });
  const operators = useWatch({ control: formControl, name: "conditions" }).map((c) => c.operator);
  const scopeOptions =
    scopeType === "region"
      ? index.dataset.regions
      : scopeType === "market"
        ? index.dataset.markets
        : [];

  const onSubmit = handleSubmit((rule) => {
    save.mutate(rule, {
      onSuccess: () => reset(DEFAULT_RULE),
      onError: (error) => {
        // What was typed stays in the form; a field-level refusal lands on its field.
        if (error instanceof SaveError && error.field === "name") {
          setError("name", { message: error.message });
          setFocus("name");
        }
      },
    });
  });
  const failure =
    save.isError && !(save.error instanceof SaveError && save.error.field)
      ? save.error.message
      : null;
  const errorCount = Object.keys(errors).length;

  return (
    <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <form
        onSubmit={onSubmit}
        noValidate
        aria-labelledby="rule-form-heading"
        className="border-line bg-surface flex flex-col gap-5 rounded-(--radius-card) border p-5"
      >
        <h2 id="rule-form-heading" className="font-display text-[17px] font-semibold">
          New alert rule
        </h2>

        <Field label="Rule name" error={errors.name?.message}>
          {(props) => (
            <input {...props} {...register("name")} autoComplete="off" className={control} />
          )}
        </Field>

        <fieldset className="grid gap-3 @md:grid-cols-2">
          <legend className="font-display mb-2 text-[15px] font-semibold">Where to look</legend>
          <Field label="Scope" error={errors.scopeType?.message}>
            {(props) => (
              <select
                {...props}
                {...register("scopeType", {
                  // A region id is not a valid market id: clear the dependent field.
                  onChange: () => setValue("scopeId", ""),
                })}
                className={control}
              >
                {SCOPE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type === "portfolio"
                      ? "Whole portfolio"
                      : type === "region"
                        ? "One region"
                        : "One market"}
                  </option>
                ))}
              </select>
            )}
          </Field>
          {scopeType !== "portfolio" && (
            <Field
              label={scopeType === "region" ? "Region" : "Market"}
              error={errors.scopeId?.message}
            >
              {(props) => (
                <select {...props} {...register("scopeId")} className={control}>
                  <option value="">Choose…</option>
                  {scopeOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="font-display mb-2 text-[15px] font-semibold">Conditions</legend>
          {fields.length > 1 && (
            <Field label="Flag a market when" error={errors.match?.message} className="max-w-xs">
              {(props) => (
                <select {...props} {...register("match")} className={control}>
                  <option value="all">all conditions are true</option>
                  <option value="any">any condition is true</option>
                </select>
              )}
            </Field>
          )}
          {fields.map((field, i) => {
            const fieldErrors = errors.conditions?.[i];
            return (
              <fieldset
                key={field.id}
                className="border-line bg-ground grid gap-3 rounded-(--radius-control) border p-3 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
              >
                <legend className="sr-only">Condition {i + 1}</legend>
                <Field label="Measure" error={fieldErrors?.metric?.message}>
                  {(props) => (
                    <select {...props} {...register(`conditions.${i}.metric`)} className={control}>
                      {METRICS.map((metric) => (
                        <option key={metric} value={metric}>
                          {METRIC_LABEL[metric]}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label="Comparison" error={fieldErrors?.operator?.message}>
                  {(props) => (
                    <select
                      {...props}
                      {...register(`conditions.${i}.operator`)}
                      className={control}
                    >
                      {OPERATORS.map((operator) => (
                        <option key={operator} value={operator}>
                          {OPERATOR_LABEL[operator]}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field
                  label={operators[i] === "between" ? "From" : "Value"}
                  error={fieldErrors?.value?.message}
                >
                  {(props) => (
                    <input
                      {...props}
                      {...register(`conditions.${i}.value`, { valueAsNumber: true })}
                      type="number"
                      step="any"
                      inputMode="decimal"
                      className={control}
                    />
                  )}
                </Field>
                {operators[i] === "between" ? (
                  <Field label="To" error={fieldErrors?.valueTo?.message}>
                    {(props) => (
                      <input
                        {...props}
                        {...register(`conditions.${i}.valueTo`, {
                          setValueAs: (v: string) =>
                            v === "" || v == null ? undefined : Number(v),
                          shouldUnregister: true,
                        })}
                        type="number"
                        step="any"
                        inputMode="decimal"
                        className={control}
                      />
                    )}
                  </Field>
                ) : (
                  <span className="hidden @2xl:block" />
                )}
                <button
                  type="button"
                  onClick={() => remove(i)}
                  disabled={fields.length === 1}
                  aria-label={`Remove condition ${i + 1}`}
                  className="border-line-strong bg-surface h-10 self-end rounded-(--radius-control) border px-3 text-[13px] font-medium disabled:opacity-40"
                >
                  Remove
                </button>
              </fieldset>
            );
          })}
          {errors.conditions?.root?.message && (
            <p className="text-below-strong text-[13px] font-medium">
              {errors.conditions.root.message}
            </p>
          )}
          <button
            type="button"
            onClick={() =>
              append(
                { metric: "growth", operator: "lt", value: 0 },
                { focusName: `conditions.${fields.length}.metric` },
              )
            }
            disabled={fields.length >= MAX_CONDITIONS}
            className="border-line-strong bg-surface h-10 self-start rounded-(--radius-control) border px-3 font-medium disabled:opacity-40"
          >
            Add a condition
          </button>
          {fields.length >= MAX_CONDITIONS && (
            <p className="text-muted text-xs">
              A rule can have at most {MAX_CONDITIONS} conditions.
            </p>
          )}
        </fieldset>

        <fieldset className="grid gap-3 @md:grid-cols-3">
          <legend className="font-display mb-2 text-[15px] font-semibold">Who to tell</legend>
          <Field label="Severity" error={errors.severity?.message}>
            {(props) => (
              <select {...props} {...register("severity")} className={`${control} capitalize`}>
                {SEVERITIES.map((severity) => (
                  <option key={severity} value={severity}>
                    {severity}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Send by" error={errors.channel?.message}>
            {(props) => (
              <select
                {...props}
                {...register("channel", { deps: ["recipient"] })}
                className={`${control} capitalize`}
              >
                {CHANNELS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            label={channel === "email" ? "Email address" : "Slack channel"}
            hint={channel === "slack" ? "For example #market-ops" : undefined}
            error={errors.recipient?.message}
          >
            {(props) => (
              <input
                {...props}
                {...register("recipient")}
                type={channel === "email" ? "email" : "text"}
                autoComplete={channel === "email" ? "email" : "off"}
                className={control}
              />
            )}
          </Field>
        </fieldset>

        {failure && (
          <div role="alert" className="border-ink rounded-(--radius-control) border-2 p-3">
            <p className="font-bold">The rule was not saved</p>
            <p>{failure} Nothing you entered was lost; you can try again.</p>
          </div>
        )}
        <p role="status" className="sr-only">
          {submitCount > 0 && errorCount > 0
            ? `${errorCount} parts of the form need attention.`
            : ""}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={save.isPending}
            className="bg-ink text-surface h-11 rounded-(--radius-control) px-5 font-semibold disabled:opacity-60"
          >
            {save.isPending ? "Saving…" : "Save rule"}
          </button>
          {submitCount > 0 && !isValid && (
            <p className="text-below-strong text-[13px] font-medium">
              Fix the marked fields to save.
            </p>
          )}
        </div>
      </form>
      <Preview control={formControl} />
    </div>
  );
}
