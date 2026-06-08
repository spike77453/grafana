import { useState } from 'react';
import {
  type Control,
  type FieldValues,
  type Path,
  type PathValue,
  type UseFormRegister,
  type UseFormSetValue,
  Controller,
  useWatch,
} from 'react-hook-form';

import { t } from '@grafana/i18n';
import {
  Button,
  Checkbox,
  ControlledCollapse,
  Field,
  Input,
  RadioButtonGroup,
  SecretTextArea,
  Stack,
  TextArea,
} from '@grafana/ui';

import { GPGSigningKeyInfo } from '../Shared/GPGSigningKeyInfo';
import {
  getCommitterRequiredMessage,
  type getGitProviderFields,
  getSigningFormatOptions,
  getSigningKeyPlaceholder,
} from '../Wizard/fields';
import { type RepoType } from '../Wizard/types';
import { getHasTokenInstructions } from '../utils/git';

type GitProviderFields = NonNullable<ReturnType<typeof getGitProviderFields>>;

interface Props<T extends FieldValues> {
  register: UseFormRegister<T>;
  control: Control<T>;
  setValue: UseFormSetValue<T>;
  messageTemplateName: Path<T>;
  enforceTemplateName: Path<T>;
  type: RepoType;
  gitFields: GitProviderFields;
  signingFormatName: Path<T>;
  signingKeyName: Path<T>;
  smimeCertificateName: Path<T>;
  committerNameName: Path<T>;
  committerEmailName: Path<T>;
  defaultSigningKeyConfigured?: boolean;
}

/**
 * Advanced commit options (RepositorySpec.commit / CommitOptions). Collapsed by
 * default since the built-in defaults are sensible and most users won't change
 * them.
 */
export function CommitOptionsSection<T extends FieldValues>({
  register,
  control,
  setValue,
  messageTemplateName,
  enforceTemplateName,
  type,
  gitFields,
  signingFormatName,
  signingKeyName,
  smimeCertificateName,
  committerNameName,
  committerEmailName,
  defaultSigningKeyConfigured,
}: Props<T>) {
  const [signingKeyConfigured, setSigningKeyConfigured] = useState(Boolean(defaultSigningKeyConfigured));
  const signingFormat = useWatch({ control, name: signingFormatName }) ?? 'none';
  const signingEnabled = signingFormat !== 'none';
  const signingRequired = signingEnabled && !signingKeyConfigured;
  const committerRequiredMessage = getCommitterRequiredMessage();
  const hasTokenInstructions = getHasTokenInstructions(type);

  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
  const empty = '' as PathValue<T, Path<T>>;
  const notEmpty = (val: unknown) => typeof val === 'string' && val.trim().length > 0;
  const validateCommitter = (val: unknown) => !signingRequired || notEmpty(val) || committerRequiredMessage;
  const validateSigningKey = (val: unknown) =>
    !signingRequired ||
    notEmpty(val) ||
    t('provisioning.commit-options.signing-key-required', 'Signing key is required');
  const validateSmimeCertificate = (val: unknown) =>
    !signingRequired ||
    signingFormat !== 'smime' ||
    notEmpty(val) ||
    t('provisioning.commit-options.smime-certificate-required', 'Certificate is required');

  const resetSigning = () => {
    setValue(signingKeyName, empty);
    setValue(smimeCertificateName, empty);
    setValue(committerNameName, empty);
    setValue(committerEmailName, empty);
    setSigningKeyConfigured(false);
  };

  return (
    <ControlledCollapse
      label={t('provisioning.commit-options.label-commit-options', 'Commit options (advanced)')}
      isOpen={signingEnabled}
    >
      <Stack direction="column" gap={2}>
        <Field
          noMargin
          label={t('provisioning.config-form.label-commit-message-template', 'Commit message template')}
          description={t(
            'provisioning.config-form.description-commit-message-template',
            'Default commit message when saving a provisioned resource. Available placeholders: {{actionVar}} (create/update/delete/move/rename), {{kindVar}} (dashboard/folder), {{idVar}}, {{titleVar}}, {{userNameVar}}, {{userLoginVar}}, {{userEmailVar}}. A "Grafana-saved-by: <name> (<login>)" trailer is appended automatically. Leave empty to use the built-in defaults.',
            {
              actionVar: '{{action}}',
              kindVar: '{{resourceKind}}',
              idVar: '{{resourceID}}',
              titleVar: '{{title}}',
              userNameVar: '{{userName}}',
              userLoginVar: '{{userLogin}}',
              userEmailVar: '{{userEmail}}',
            }
          )}
        >
          <Input
            id="commit-message-template"
            {...register(messageTemplateName)}
            placeholder={t(
              'provisioning.config-form.placeholder-commit-message-template',
              'feat(dashboards): {{actionVar}} {{titleVar}}',
              { actionVar: '{{action}}', titleVar: '{{title}}' }
            )}
          />
        </Field>

        <Field noMargin>
          <Checkbox
            {...register(enforceTemplateName)}
            label={t('provisioning.commit-options.label-enforce-template', 'Enforce commit message template')}
            description={t(
              'provisioning.commit-options.description-enforce-template',
              'Pre-fill the commit message in save dialogs from the template above and make it read-only. The "Grafana-saved-by" trailer is always appended.'
            )}
          />
        </Field>

        {gitFields.signingFormatConfig && (
          <Field
            noMargin
            label={gitFields.signingFormatConfig.label}
            description={
              hasTokenInstructions ? <GPGSigningKeyInfo type={type} /> : gitFields.signingFormatConfig.description
            }
          >
            <Stack gap={2} alignItems="center">
              <Controller
                name={signingFormatName}
                control={control}
                render={({ field: { ref, ...field } }) => (
                  <RadioButtonGroup
                    {...field}
                    options={getSigningFormatOptions()}
                    disabled={signingEnabled && signingKeyConfigured}
                    onChange={(value) => {
                      field.onChange(value);
                      setValue(signingKeyName, empty);
                      setValue(smimeCertificateName, empty);
                      setSigningKeyConfigured(false);
                    }}
                  />
                )}
              />
              {signingEnabled && signingKeyConfigured && (
                <Button variant="secondary" onClick={resetSigning}>
                  {t('provisioning.commit-options.label-reset-signing', 'Reset')}
                </Button>
              )}
            </Stack>
          </Field>
        )}
        {signingEnabled && gitFields.signingKeyConfig && (
          <>
            <Controller
              name={signingKeyName}
              control={control}
              rules={{ validate: validateSigningKey }}
              render={({ field: { ref, ...field }, fieldState }) => (
                <Field
                  noMargin
                  htmlFor="signingKey"
                  required={signingEnabled}
                  label={gitFields.signingKeyConfig?.label}
                  description={gitFields.signingKeyConfig?.description}
                  error={fieldState.error?.message}
                  invalid={!!fieldState.error}
                >
                  {signingKeyConfigured ? (
                    <TextArea
                      id="signingKey"
                      disabled
                      value={t('provisioning.commit-options.signing-key-configured', 'Configured')}
                      rows={1}
                    />
                  ) : (
                    <SecretTextArea
                      {...field}
                      id="signingKey"
                      invalid={!!fieldState.error}
                      placeholder={getSigningKeyPlaceholder(signingFormat)}
                      isConfigured={false}
                      onReset={resetSigning}
                      rows={8}
                      grow
                    />
                  )}
                </Field>
              )}
            />
          </>
        )}
        {signingEnabled && gitFields.signingKeyConfig && (
          <>
            {signingFormat === 'smime' && gitFields.smimeCertificateConfig && (
              <Controller
                name={smimeCertificateName}
                control={control}
                rules={{ validate: validateSmimeCertificate }}
                render={({ field: { ref, ...field }, fieldState }) => (
                  <Field
                    noMargin
                    htmlFor="smimeCertificate"
                    required={signingFormat === 'smime'}
                    label={gitFields.smimeCertificateConfig?.label}
                    description={gitFields.smimeCertificateConfig?.description}
                    error={fieldState.error?.message}
                    invalid={!!fieldState.error}
                  >
                    <TextArea
                      {...field}
                      id="smimeCertificate"
                      invalid={!!fieldState.error}
                      placeholder={gitFields.smimeCertificateConfig?.placeholder}
                      disabled={signingKeyConfigured}
                      value={
                        signingKeyConfigured
                          ? t('provisioning.commit-options.smime-certificate-configured', 'Configured')
                          : field.value
                      }
                      rows={signingKeyConfigured ? 1 : 8}
                    />
                  </Field>
                )}
              />
            )}
            {gitFields.commitCommitterNameConfig && (
              <Controller
                name={committerNameName}
                control={control}
                rules={{ validate: validateCommitter }}
                render={({ field: { ref, ...field }, fieldState }) => (
                  <Field
                    noMargin
                    htmlFor="commit-committer-name"
                    required={signingEnabled}
                    label={gitFields.commitCommitterNameConfig?.label}
                    description={gitFields.commitCommitterNameConfig?.description}
                    error={fieldState.error?.message}
                    invalid={!!fieldState.error}
                  >
                    <Input
                      {...field}
                      id="commit-committer-name"
                      disabled={signingKeyConfigured}
                      placeholder={gitFields.commitCommitterNameConfig?.placeholder}
                    />
                  </Field>
                )}
              />
            )}
            {gitFields.commitCommitterEmailConfig && (
              <Controller
                name={committerEmailName}
                control={control}
                rules={{ validate: validateCommitter }}
                render={({ field: { ref, ...field }, fieldState }) => (
                  <Field
                    noMargin
                    htmlFor="commit-committer-email"
                    required={signingEnabled}
                    label={gitFields.commitCommitterEmailConfig?.label}
                    description={gitFields.commitCommitterEmailConfig?.description}
                    error={fieldState.error?.message}
                    invalid={!!fieldState.error}
                  >
                    <Input
                      {...field}
                      id="commit-committer-email"
                      type="email"
                      disabled={signingKeyConfigured}
                      placeholder={gitFields.commitCommitterEmailConfig?.placeholder}
                    />
                  </Field>
                )}
              />
            )}
          </>
        )}
      </Stack>
    </ControlledCollapse>
  );
}
