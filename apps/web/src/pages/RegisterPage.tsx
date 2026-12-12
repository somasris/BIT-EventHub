import { YEAR_OF_STUDY_OPTIONS, registerSchema } from '@bit-event-hub/shared';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertBanner } from '../components/AlertBanner';
import { FormField, INPUT_CLASS } from '../components/FormField';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ApiClientError } from '../services/apiClient';
import { authApi } from '../services/authApi';
import { webEnv } from '../services/env';
import { formatYearLabel, parseCommaTags } from '../utils/formHelpers';

export function RegisterPage() {
  useDocumentTitle(`Member Registration — ${webEnv.appName}`);
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('1');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [bio, setBio] = useState('');
  const [skillsInput, setSkillsInput] = useState('');
  const [interestsInput, setInterestsInput] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const payload = {
      name,
      email,
      password,
      confirmPassword,
      department,
      yearOfStudy: Number(yearOfStudy),
      bio,
      skills: parseCommaTags(skillsInput),
      interests: parseCommaTags(interestsInput),
    };

    const parsed = registerSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authApi.register(parsed.data);
      navigate('/pending-approval', {
        replace: true,
        state: {
          email: res.user.email,
          name: res.user.name,
          justRegistered: true,
        },
      });
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.details && error.details.length > 0) {
          const serverFields: Record<string, string> = {};
          for (const detail of error.details) {
            if (detail.field) {
              serverFields[detail.field] = detail.message;
            }
          }
          setFieldErrors(serverFields);
        }
        setFormError(error.message);
      } else {
        setFormError('Unable to complete registration right now.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl py-4">
      <div className="surface-card p-7">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Member Registration</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Self-registered accounts require administrator approval before you can sign in.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-5" noValidate>
          {formError ? <AlertBanner variant="error">{formError}</AlertBanner> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="reg-name" label="Full name" error={fieldErrors.name} required>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ada Lovelace"
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField id="reg-email" label="Email address" error={fieldErrors.email} required>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ada@college.edu"
                className={INPUT_CLASS}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="reg-department"
              label="Department"
              error={fieldErrors.department}
              required
            >
              <input
                id="reg-department"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Computer Science & Engineering"
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField id="reg-year" label="Year of study" error={fieldErrors.yearOfStudy} required>
              <select
                id="reg-year"
                value={yearOfStudy}
                onChange={(e) => setYearOfStudy(e.target.value)}
                className={INPUT_CLASS}
              >
                {YEAR_OF_STUDY_OPTIONS.map((yr) => (
                  <option key={yr} value={yr}>
                    {formatYearLabel(yr)}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="reg-password"
              label="Password"
              hint="Min 10 chars with uppercase, lowercase, and a number."
              error={fieldErrors.password}
              required
            >
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField
              id="reg-confirm-password"
              label="Confirm password"
              error={fieldErrors.confirmPassword}
              required
            >
              <input
                id="reg-confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>
          </div>

          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Optional Profile Information
            </p>
            <div className="space-y-4">
              <FormField id="reg-bio" label="Short bio" error={fieldErrors.bio}>
                <textarea
                  id="reg-bio"
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell fellow BIT members about your technical focus..."
                  className={INPUT_CLASS}
                />
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="reg-skills"
                  label="Skills"
                  hint="Comma-separated (e.g., React, Python, Docker)"
                  error={fieldErrors.skills}
                >
                  <input
                    id="reg-skills"
                    type="text"
                    value={skillsInput}
                    onChange={(e) => setSkillsInput(e.target.value)}
                    placeholder="TypeScript, Python, SQL"
                    className={INPUT_CLASS}
                  />
                </FormField>

                <FormField
                  id="reg-interests"
                  label="Event interests"
                  hint="Comma-separated (e.g., Hackathons, AI/ML, CTFs)"
                  error={fieldErrors.interests}
                >
                  <input
                    id="reg-interests"
                    type="text"
                    value={interestsInput}
                    onChange={(e) => setInterestsInput(e.target.value)}
                    placeholder="Hackathons, Cloud, Competitive Coding"
                    className={INPUT_CLASS}
                  />
                </FormField>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            {isSubmitting ? 'Submitting registration...' : 'Submit registration'}
          </button>
        </form>

        <p className="mt-6 border-t border-slate-200 pt-4 text-center text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
          Already approved?{' '}
          <Link
            to="/login"
            className="font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
