import { useState, type FormEvent } from 'react';
import { Award, Briefcase, ExternalLink, FolderGit2, GraduationCap, Plus } from 'lucide-react';
import { apiRequest } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input, Select, Textarea } from '../../components/ui/Input';
import { useToast } from '../../components/ui/Toast';

export interface CandidateProfileData {
  slug: string;
  headline: string;
  summary: string;
  location: string;
  githubUrl: string;
  linkedinUrl: string;
  portfolioTheme: 'modern' | 'minimal' | 'executive' | 'academic';
  isPublic: boolean;
  openToWork: boolean;
  targetRoles: string[];
  completenessScore: number;
}

export function ProfilePortfolioPage({
  initialProfile = {
    slug: 'avinash-dev',
    headline: 'Full-Stack & Distributed Systems Engineer',
    summary: 'Designing reliable web platforms, developer tooling, and scalable backend APIs.',
    location: 'Remote',
    githubUrl: 'https://github.com/Avinash1905',
    linkedinUrl: '',
    portfolioTheme: 'modern',
    isPublic: true,
    openToWork: true,
    targetRoles: ['Senior Backend Engineer', 'Full-Stack Engineer'],
    completenessScore: 70,
  },
  initialExperiences = [
    { id: 'exp_1', company: 'TechFlow', title: 'Software Engineer', startDate: '2024-06', endDate: 'Present' },
  ],
  initialProjects = [
    { id: 'prj_1', name: 'JobTrack', tagline: 'Career & placement workspace', techStack: ['TypeScript', 'React', 'SQLite'] },
  ],
}: {
  initialProfile?: CandidateProfileData;
  initialExperiences?: Array<{ id: string; company: string; title: string; startDate: string; endDate?: string }>;
  initialProjects?: Array<{ id: string; name: string; tagline: string; techStack: string[] }>;
}) {
  const { accessToken } = useAuth();
  const { pushToast } = useToast();
  const [profile, setProfile] = useState<CandidateProfileData>(initialProfile);
  const [experiences, setExperiences] = useState(initialExperiences);
  const [projects, setProjects] = useState(initialProjects);
  const [newExpCompany, setNewExpCompany] = useState('');
  const [newExpTitle, setNewExpTitle] = useState('');
  const [newProjName, setNewProjName] = useState('');
  const [newProjTagline, setNewProjTagline] = useState('');

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    if (accessToken) {
      await apiRequest('/api/v1/profiles/me', {
        method: 'PUT',
        token: accessToken,
        body: {
          slug: profile.slug,
          headline: profile.headline,
          summary: profile.summary,
          location: profile.location || null,
          githubUrl: profile.githubUrl || null,
          linkedinUrl: profile.linkedinUrl || null,
          portfolioTheme: profile.portfolioTheme,
          isPublic: profile.isPublic,
          openToWork: profile.openToWork,
          targetRoles: profile.targetRoles,
        },
      });
    }
    pushToast({ title: 'Candidate profile saved', tone: 'success' });
  }

  function addExperienceLocal(e: FormEvent) {
    e.preventDefault();
    if (!newExpCompany.trim() || !newExpTitle.trim()) return;
    setExperiences((prev) => [
      {
        id: `exp_${Date.now()}`,
        company: newExpCompany.trim(),
        title: newExpTitle.trim(),
        startDate: '2026-01',
        endDate: 'Present',
      },
      ...prev,
    ]);
    setNewExpCompany('');
    setNewExpTitle('');
  }

  function addProjectLocal(e: FormEvent) {
    e.preventDefault();
    if (!newProjName.trim()) return;
    setProjects((prev) => [
      {
        id: `prj_${Date.now()}`,
        name: newProjName.trim(),
        tagline: newProjTagline.trim(),
        techStack: ['TypeScript'],
      },
      ...prev,
    ]);
    setNewProjName('');
    setNewProjTagline('');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <CardHeader
          title="Candidate Profile & Public Portfolio"
          subtitle={`Portfolio URL: /profiles/public/${profile.slug}`}
          actions={
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <Badge tone={profile.completenessScore >= 80 ? 'success' : 'info'}>
                Completeness: {profile.completenessScore}%
              </Badge>
              <Badge tone={profile.isPublic ? 'success' : 'neutral'}>
                <ExternalLink size={11} /> {profile.isPublic ? 'Public' : 'Private'}
              </Badge>
            </div>
          }
        />
        <CardBody>
          <div
            style={{
              height: 8,
              borderRadius: 999,
              background: 'var(--bg-subtle)',
              overflow: 'hidden',
              marginBottom: 18,
            }}
          >
            <div
              style={{
                width: `${profile.completenessScore}%`,
                height: '100%',
                background: 'var(--brand-500)',
              }}
            />
          </div>

          <form onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Input
                label="Headline"
                value={profile.headline}
                onChange={(e) => setProfile({ ...profile, headline: e.target.value })}
              />
              <Input
                label="Public Portfolio Slug"
                value={profile.slug}
                onChange={(e) => setProfile({ ...profile, slug: e.target.value })}
              />
            </div>
            <Textarea
              label="Professional Summary"
              rows={3}
              value={profile.summary}
              onChange={(e) => setProfile({ ...profile, summary: e.target.value })}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
              <Input
                label="Location"
                value={profile.location}
                onChange={(e) => setProfile({ ...profile, location: e.target.value })}
              />
              <Input
                label="GitHub URL"
                value={profile.githubUrl}
                onChange={(e) => setProfile({ ...profile, githubUrl: e.target.value })}
              />
              <Select
                label="Portfolio Theme"
                value={profile.portfolioTheme}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    portfolioTheme: e.target.value as CandidateProfileData['portfolioTheme'],
                  })
                }
                options={[
                  { label: 'Modern', value: 'modern' },
                  { label: 'Minimal', value: 'minimal' },
                  { label: 'Executive', value: 'executive' },
                  { label: 'Academic CV', value: 'academic' },
                ]}
              />
            </div>

            <div style={{ display: 'flex', gap: 18, alignItems: 'center' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={profile.isPublic}
                  onChange={(e) => setProfile({ ...profile, isPublic: e.target.checked })}
                />
                Public portfolio enabled
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={profile.openToWork}
                  onChange={(e) => setProfile({ ...profile, openToWork: e.target.checked })}
                />
                Open to opportunities
              </label>
            </div>

            <div>
              <Button type="submit">Save Profile &amp; Portfolio</Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <Card>
          <CardHeader title="Work Experience" actions={<Briefcase size={17} />} />
          <CardBody>
            <form onSubmit={addExperienceLocal} style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
              <Input
                placeholder="Company"
                value={newExpCompany}
                onChange={(e) => setNewExpCompany(e.target.value)}
              />
              <Input
                placeholder="Role Title"
                value={newExpTitle}
                onChange={(e) => setNewExpTitle(e.target.value)}
              />
              <Button size="sm" type="submit" leftIcon={<Plus size={14} />}>
                Add
              </Button>
            </form>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {experiences.map((exp) => (
                <div key={exp.id} style={{ padding: 10, borderRadius: 8, background: 'var(--bg-subtle)' }}>
                  <div style={{ fontWeight: 600 }}>{exp.title}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {exp.company} • {exp.startDate} – {exp.endDate ?? 'Present'}
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Portfolio Projects" actions={<FolderGit2 size={17} />} />
          <CardBody>
            <form onSubmit={addProjectLocal} style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
              <Input
                placeholder="Project Name"
                value={newProjName}
                onChange={(e) => setNewProjName(e.target.value)}
              />
              <Input
                placeholder="Tagline"
                value={newProjTagline}
                onChange={(e) => setNewProjTagline(e.target.value)}
              />
              <Button size="sm" type="submit" leftIcon={<Plus size={14} />}>
                Add
              </Button>
            </form>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {projects.map((p) => (
                <div key={p.id} style={{ padding: 10, borderRadius: 8, background: 'var(--bg-subtle)' }}>
                  <div style={{ fontWeight: 600 }}>{p.name}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{p.tagline}</div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <Card>
          <CardHeader title="Education History" actions={<GraduationCap size={17} />} />
          <CardBody>B.Tech in Computer Science — Ready to sync with backend profile API.</CardBody>
        </Card>
        <Card>
          <CardHeader title="Certifications" actions={<Award size={17} />} />
          <CardBody>Manage verified technical certifications and credential URLs.</CardBody>
        </Card>
      </div>
    </div>
  );
}
