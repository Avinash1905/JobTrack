import { useState, type FormEvent } from 'react';
import { Bookmark, Briefcase, MapPin, Plus, Search, Sparkles } from 'lucide-react';
import { apiRequest } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export interface JobListingItem {
  job: {
    id: string;
    companyName: string;
    title: string;
    location: string;
    workMode: 'remote' | 'hybrid' | 'onsite';
    employmentType: string;
    experienceLevel: string;
    salaryMin: number | null;
    salaryMax: number | null;
    salaryCurrency: string;
    skills: string[];
    description: string;
    applyUrl: string | null;
    publishedAt: string | null;
  };
  relevanceScore: number;
}

export function JobDiscoveryPage({
  initialJobs = [],
}: {
  initialJobs?: JobListingItem[];
}) {
  const { accessToken } = useAuth();
  const { pushToast } = useToast();
  const [jobs, setJobs] = useState<JobListingItem[]>(initialJobs);
  const [queryText, setQueryText] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('');
  const [minSalary, setMinSalary] = useState('');
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [selectedJob, setSelectedJob] = useState<JobListingItem | null>(null);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [searchName, setSearchName] = useState('');
  const [loading, setLoading] = useState(false);

  async function runSearch(e?: FormEvent) {
    e?.preventDefault();
    setLoading(true);
    try {
      const items = await apiRequest<JobListingItem[]>('/api/v1/jobs', {
        query: {
          q: queryText || undefined,
          workMode: workMode || undefined,
          experienceLevel: experienceLevel || undefined,
          minSalaryAnnual: minSalary || undefined,
        },
      });
      setJobs(items);
    } catch (err) {
      pushToast({
        title: 'Search error',
        description: err instanceof Error ? err.message : 'Unable to load jobs',
        tone: 'danger',
      });
    } finally {
      setLoading(false);
    }
  }

  async function toggleBookmark(jobId: string) {
    if (!accessToken) {
      pushToast({ title: 'Sign in to bookmark jobs', tone: 'warning' });
      return;
    }
    const isBookmarked = bookmarkedIds.has(jobId);
    if (isBookmarked) {
      await apiRequest(`/api/v1/jobs/${jobId}/bookmark`, { method: 'DELETE', token: accessToken });
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        next.delete(jobId);
        return next;
      });
    } else {
      await apiRequest(`/api/v1/jobs/${jobId}/bookmark`, {
        method: 'PUT',
        token: accessToken,
        body: { folder: 'favorites' },
      });
      setBookmarkedIds((prev) => new Set(prev).add(jobId));
      pushToast({ title: 'Job bookmarked', tone: 'success' });
    }
  }

  async function trackJob(item: JobListingItem) {
    if (!accessToken) {
      pushToast({ title: 'Sign in to track applications', tone: 'warning' });
      return;
    }
    await apiRequest('/api/v1/applications', {
      method: 'POST',
      token: accessToken,
      body: {
        jobId: item.job.id,
        companyName: item.job.companyName,
        jobTitle: item.job.title,
        location: item.job.location,
        workMode: item.job.workMode,
        status: 'saved',
        expectedSalary: item.job.salaryMax ?? item.job.salaryMin ?? undefined,
      },
    });
    pushToast({ title: `Tracked ${item.job.title}`, tone: 'success' });
  }

  async function saveCurrentSearch(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !searchName.trim()) return;
    await apiRequest('/api/v1/jobs/saved-searches', {
      method: 'POST',
      token: accessToken,
      body: {
        name: searchName.trim(),
        queryText,
        filters: {
          ...(workMode ? { workMode } : {}),
          ...(experienceLevel ? { experienceLevel } : {}),
          ...(minSalary ? { minSalaryAnnual: Number(minSalary) } : {}),
        },
        alertFrequency: 'daily',
      },
    });
    setSaveModalOpen(false);
    setSearchName('');
    pushToast({ title: 'Saved search created', tone: 'success' });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <CardHeader
          title="Job Discovery & Boolean Search"
          subtitle='Supports boolean queries like ("senior engineer" OR staff) AND typescript NOT intern'
          actions={
            <Button variant="secondary" size="sm" onClick={() => setSaveModalOpen(true)}>
              Save Search Alert
            </Button>
          }
        />
        <CardBody>
          <form
            onSubmit={runSearch}
            style={{
              display: 'grid',
              gridTemplateColumns: '2fr 1fr 1fr 1fr auto',
              gap: 12,
              alignItems: 'end',
            }}
          >
            <Input
              label="Boolean Keywords"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="typescript AND remote NOT php"
            />
            <Select
              label="Work Mode"
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value)}
              options={[
                { label: 'All Modes', value: '' },
                { label: 'Remote', value: 'remote' },
                { label: 'Hybrid', value: 'hybrid' },
                { label: 'Onsite', value: 'onsite' },
              ]}
            />
            <Select
              label="Experience"
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value)}
              options={[
                { label: 'All Levels', value: '' },
                { label: 'Intern', value: 'intern' },
                { label: 'Entry', value: 'entry' },
                { label: 'Mid', value: 'mid' },
                { label: 'Senior', value: 'senior' },
                { label: 'Staff', value: 'staff' },
              ]}
            />
            <Input
              label="Min Annual Salary"
              type="number"
              value={minSalary}
              onChange={(e) => setMinSalary(e.target.value)}
              placeholder="120000"
            />
            <Button type="submit" loading={loading} leftIcon={<Search size={15} />}>
              Search
            </Button>
          </form>
        </CardBody>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
        {jobs.map((item) => {
          const { job } = item;
          const isSaved = bookmarkedIds.has(job.id);
          return (
            <Card key={job.id}>
              <CardBody>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15.5 }}>{job.title}</div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{job.companyName}</div>
                  </div>
                  <Badge tone="info">
                    <Sparkles size={11} /> {item.relevanceScore}%
                  </Badge>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10, fontSize: 12.5 }}>
                  <Badge tone="neutral">
                    <MapPin size={11} /> {job.location}
                  </Badge>
                  <Badge tone="neutral">{job.workMode}</Badge>
                  <Badge tone="neutral">{job.experienceLevel}</Badge>
                  {job.salaryMax && (
                    <Badge tone="success">
                      {job.salaryCurrency} {job.salaryMin?.toLocaleString() ?? '?'}–
                      {job.salaryMax.toLocaleString()}
                    </Badge>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                  {job.skills.slice(0, 5).map((s) => (
                    <span
                      key={s}
                      style={{
                        fontSize: 11.5,
                        padding: '2px 7px',
                        borderRadius: 4,
                        background: 'var(--bg-subtle)',
                      }}
                    >
                      {s}
                    </span>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                  <Button size="sm" leftIcon={<Plus size={14} />} onClick={() => trackJob(item)}>
                    Track
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setSelectedJob(item)}>
                    Details
                  </Button>
                  <Button
                    size="sm"
                    variant={isSaved ? 'primary' : 'ghost'}
                    aria-label={`Bookmark ${job.title}`}
                    onClick={() => toggleBookmark(job.id)}
                  >
                    <Bookmark size={14} />
                  </Button>
                </div>
              </CardBody>
            </Card>
          );
        })}
      </div>

      {jobs.length === 0 && (
        <Card>
          <CardBody>
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 24 }}>
              <Briefcase size={24} style={{ marginBottom: 8 }} />
              <div>No jobs matched your criteria. Try broadening your boolean query.</div>
            </div>
          </CardBody>
        </Card>
      )}

      <Modal
        open={Boolean(selectedJob)}
        title={selectedJob ? `${selectedJob.job.title} — ${selectedJob.job.companyName}` : ''}
        onClose={() => setSelectedJob(null)}
      >
        {selectedJob && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{selectedJob.job.description}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {selectedJob.job.skills.map((s) => (
                <Badge key={s} tone="info">
                  {s}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={saveModalOpen} title="Save Job Search Alert" onClose={() => setSaveModalOpen(false)}>
        <form onSubmit={saveCurrentSearch} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input
            label="Alert Name"
            required
            value={searchName}
            onChange={(e) => setSearchName(e.target.value)}
            placeholder="Senior Remote TypeScript Roles"
          />
          <Button type="submit">Save Alert</Button>
        </form>
      </Modal>
    </div>
  );
}
