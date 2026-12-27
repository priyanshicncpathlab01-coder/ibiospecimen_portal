import Alert from '../Alert';
import Input from '../Input';
import Textarea from '../Textarea';
import ChoiceGroup from './ChoiceGroup';
import { CONSENT_WAIVER, LIMITS, OTHER, QUESTIONS } from '../../utils/proposals';

const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);

/**
 * Human Biological Samples Questionnaire: eleven mandatory questions, nothing preselected. "Other" answers and
 * restrictions of use open an extra field. Only proposal-level sample information is asked for, never donor data.
 */
export default function Questionnaire({ register, watch, errors, disabled }) {
  const q = watch('questionnaire');
  const err = (name) => errors[`questionnaire.${name}`];

  return (
    <div className="space-y-6">
      <Alert type="info">
        Answer for the samples offered as a whole. Do not enter information that identifies an individual donor. Completing
        this questionnaire is not proof of ethical or regulatory compliance; the platform’s compliance review still applies.
      </Alert>
      <ol className="space-y-6">
        {QUESTIONS.map((question, index) => {
          const value = q?.[question.name];
          const otherSelected = question.multiple ? asList(value).includes(OTHER) : value === OTHER;
          const waiver = asList(q?.ethicalApprovals).includes(CONSENT_WAIVER);
          return (
            <li key={question.name} className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
              <ChoiceGroup
                name={`questionnaire.${question.name}`}
                legend={`Question ${index + 1}: ${question.title}`}
                description={question.text}
                options={question.options}
                multiple={question.multiple}
                columns={question.columns}
                required
                register={register}
                error={err(question.name)}
                disabled={disabled}
              >
                {question.name === 'usageRestricted' && (
                  <Textarea
                    label="Restrictions of Use"
                    required={value === 'YES' || waiver}
                    rows={3}
                    maxLength={LIMITS.longText}
                    hint="Please also list restrictions of use as per consent waiver samples, i.e. no identifiable analysis (e.g. genome sequencing)."
                    error={err('restrictionsOfUse')}
                    className="mt-4"
                    {...register('questionnaire.restrictionsOfUse')}
                  />
                )}
                {question.otherField && otherSelected && (
                  question.otherMultiline ? (
                    <Textarea
                      label={question.otherLabel}
                      required
                      rows={3}
                      maxLength={LIMITS.longText}
                      error={err(question.otherField)}
                      className="mt-4"
                      {...register(`questionnaire.${question.otherField}`)}
                    />
                  ) : (
                    <Input
                      label={question.otherLabel}
                      required
                      maxLength={LIMITS.otherText}
                      error={err(question.otherField)}
                      className="mt-4 sm:max-w-md"
                      {...register(`questionnaire.${question.otherField}`)}
                    />
                  )
                )}
              </ChoiceGroup>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
