import {
  YEAR_OF_STUDY_OPTIONS,
  changePasswordSchema,
  updateMyProfileSchema,
  type AuthUserDto,
} from '@bit-event-hub/shared';
import { useQuery } from '@tanstack/react-query';
import { Award } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../../components/AlertBanner';
import { AchievementLevelBadge, VisibilityBadge } from '../../components/EventBadges';
import { FormField, INPUT_CLASS } from '../../components/FormField';
import { AccountStatusBadge, RoleBadge } from '../../components/StatusBadges';
import { useAuth } from '../../features/auth/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { ApiClientError } from '../../services/apiClient';
import { authApi, profileApi } from '../../services/authApi';
import { webEnv } from '../../services/env';
import { achievementsApi } from '../../services/phase6Api';
import { formatShortDate } from '../../utils/dateHelpers';
import { formatYearLabel, parseCommaTags } from '../../utils/formHelpers';

function ProfileEditForm({
  user,
  onSaved,
}: {
  user: AuthUserDto;
  onSaved: (updated: AuthUserDto) => void;
}) {
  const [name, setName] = useState(user.name);
  const [department, setDepartment] = useState(user.profile?.department ?? '');
  const [yearOfStudy, setYearOfStudy] = useState(String(user.profile?.yearOfStudy ?? 1));
  const [bio, setBio] = useState(user.profile?.bio ?? '');
  const [skillsInput, setSkillsInput] = useState((user.profile?.skills ?? []).join(', '));
  const [interestsInput, setInterestsInput] = useState((user.profile?.interests ?? []).join(', '));
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileStatus, setProfileStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  async function handleProfileSubmit(event: FormEvent) {
    event.preventDefault();
    setProfileErrors({});
    setProfileStatus(null);

    const parsed = updateMyProfileSchema.safeParse({
      name,
      department,
      yearOfStudy: Number(yearOfStudy),
      bio: bio.trim(),
      skills: parseCommaTags(skillsInput),
      interests: parseCommaTags(interestsInput),
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setProfileErrors(nextErrors);
      return;
    }

    setIsSavingProfile(true);
    try {
      const res = await profileApi.updateMe(parsed.data);
      onSaved(res.user);
      setProfileStatus({ type: 'success', message: res.message });
    } catch (error) {
      setProfileStatus({
        type: 'error',
        message: error instanceof ApiClientError ? error.message : 'Unable to update profile.',
      });
    } finally {
      setIsSavingProfile(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleProfileSubmit(e)} className="mt-5 space-y-4" noValidate>
      {profileStatus ? (
        <AlertBanner variant={profileStatus.type}>{profileStatus.message}</AlertBanner>
      ) : null}

      <FormField id="profile-name" label="Full name" error={profileErrors.name} required>
        <input
          id="profile-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={INPUT_CLASS}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="profile-department"
          label="Department"
          error={profileErrors.department}
          required
        >
          <input
            id="profile-department"
            type="text"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField
          id="profile-year"
          label="Year of study"
          error={profileErrors.yearOfStudy}
          required
        >
          <select
            id="profile-year"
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

      <FormField id="profile-bio" label="Bio" error={profileErrors.bio}>
        <textarea
          id="profile-bio"
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Share your technical focus, past hackathons, or learning goals..."
          className={INPUT_CLASS}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="profile-skills"
          label="Skills"
          hint="Comma-separated"
          error={profileErrors.skills}
        >
          <input
            id="profile-skills"
            type="text"
            value={skillsInput}
            onChange={(e) => setSkillsInput(e.target.value)}
            placeholder="React, Node.js, PostgreSQL"
            className={INPUT_CLASS}
          />
        </FormField>

        <FormField
          id="profile-interests"
          label="Event interests"
          hint="Comma-separated"
          error={profileErrors.interests}
        >
          <input
            id="profile-interests"
            type="text"
            value={interestsInput}
            onChange={(e) => setInterestsInput(e.target.value)}
            placeholder="Hackathons, AI, Security"
            className={INPUT_CLASS}
          />
        </FormField>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSavingProfile}
          className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
        >
          {isSavingProfile ? 'Saving changes...' : 'Save profile'}
        </button>
      </div>
    </form>
  );
}

export function ProfilePage() {
  useDocumentTitle(`My Profile — ${webEnv.appName}`);
  const { user, setAuthenticatedUser } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [passwordStatus, setPasswordStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const myAchievementsQuery = useQuery({
    queryKey: ['member', 'achievements', 'profile-preview', user?.id],
    queryFn: () => achievementsApi.listMine({ page: 1, pageSize: 4 }),
    enabled: Boolean(user),
  });

  if (!user) {
    return null;
  }

  async function handlePasswordSubmit(event: FormEvent) {
    event.preventDefault();
    setPasswordErrors({});
    setPasswordStatus(null);

    const parsed = changePasswordSchema.safeParse({
      currentPassword,
      newPassword,
      confirmNewPassword,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setPasswordErrors(nextErrors);
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await authApi.changePassword(parsed.data);
      setAuthenticatedUser(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordStatus({ type: 'success', message: res.message });
    } catch (error) {
      setPasswordStatus({
        type: 'error',
        message: error instanceof ApiClientError ? error.message : 'Unable to update password.',
      });
    } finally {
      setIsSavingPassword(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <aside className="space-y-4">
        <section className="surface-card p-6">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{user.name}</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{user.email}</p>

          <div className="mt-4 flex flex-wrap gap-2">
            <RoleBadge role={user.role} />
            <AccountStatusBadge status={user.status} />
          </div>

          <dl className="mt-5 space-y-2.5 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Account Source</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-200">{user.createdVia}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Approved At</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-200">
                {user.approvedAt ? new Date(user.approvedAt).toLocaleDateString() : '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500 dark:text-slate-400">Member Since</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-200">
                {new Date(user.createdAt).toLocaleDateString()}
              </dd>
            </div>
          </dl>

          <p className="surface-subtle mt-4 p-3 text-xs text-slate-600 dark:text-slate-400">
            Account role, status, and approval metadata are managed exclusively by administrators.
          </p>
        </section>
      </aside>

      <div className="space-y-6 lg:col-span-2">
        <section className="surface-card p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Member Profile</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Keep your skills and event interests updated for future recommendations and team
            matching.
          </p>

          <ProfileEditForm
            key={`${user.id}-${user.updatedAt}`}
            user={user}
            onSaved={setAuthenticatedUser}
          />
        </section>

        <section id="security" className="surface-card p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Change Password</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Update your password regularly. Changing your password signs out other active sessions.
          </p>

          <form
            onSubmit={(e) => void handlePasswordSubmit(e)}
            className="mt-5 space-y-4"
            noValidate
          >
            {passwordStatus ? (
              <AlertBanner variant={passwordStatus.type}>{passwordStatus.message}</AlertBanner>
            ) : null}

            <FormField
              id="current-password"
              label="Current password"
              error={passwordErrors.currentPassword}
              required
            >
              <input
                id="current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="new-password"
                label="New password"
                hint="Min 10 chars, upper/lower/number."
                error={passwordErrors.newPassword}
                required
              >
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>

              <FormField
                id="confirm-new-password"
                label="Confirm new password"
                error={passwordErrors.confirmNewPassword}
                required
              >
                <input
                  id="confirm-new-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className={INPUT_CLASS}
                />
              </FormField>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSavingPassword}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
              >
                {isSavingPassword ? 'Updating password...' : 'Update password'}
              </button>
            </div>
          </form>
        </section>

        <section className="surface-card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
                <Award className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                Achievements &amp; Public Showcase
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Manage what appears on your BIT showcase profile based on achievement visibility.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <Link
                to={`/members/${user.id}`}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                View Public Profile
              </Link>
              <Link
                to="/achievements"
                className="rounded-lg bg-slate-950 px-3 py-1.5 font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                Manage Achievements
              </Link>
            </div>
          </div>

          {(myAchievementsQuery.data?.items.length ?? 0) === 0 ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No achievements logged yet.{' '}
              <Link
                to="/achievements/new"
                className="font-medium text-slate-700 hover:underline dark:text-slate-300"
              >
                Add an achievement
              </Link>
              .
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {myAchievementsQuery.data!.items.map((ach) => (
                <div key={ach.id} className="surface-subtle space-y-1.5 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {ach.title}
                    </p>
                    <AchievementLevelBadge level={ach.level} />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate">
                      {ach.eventName} • {formatShortDate(ach.achievementDate)}
                    </span>
                    <VisibilityBadge visibility={ach.visibility} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
