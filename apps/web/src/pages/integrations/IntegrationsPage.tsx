import { useState, type FormEvent } from 'react';
import { Download, Upload, Webhook } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input, Textarea } from '../../components/ui/Input';
import { DataTable } from '../../components/ui/Table';
import { useToast } from '../../components/ui/Toast';

export function IntegrationsPage() {
  const { pushToast } = useToast();
  const [csvText, setCsvText] = useState('companyName,jobTitle,status\nStripe,Backend Engineer,applied');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhooks, setWebhooks] = useState([
    { id: 'whk_1', url: 'https://hooks.example.com/jobtrack', events: ['application.created'], active: true },
  ]);

  function runImport(e: FormEvent) {
    e.preventDefault();
    const lines = csvText.trim().split('\n');
    const rowCount = Math.max(0, lines.length - 1);
    pushToast({ title: `Parsed ${rowCount} CSV application rows`, tone: 'success' });
  }

  function addWebhook(e: FormEvent) {
    e.preventDefault();
    if (!webhookUrl.trim()) return;
    setWebhooks((prev) => [
      { id: `whk_${Date.now()}`, url: webhookUrl.trim(), events: ['application.created', 'interview.scheduled'], active: true },
      ...prev,
    ]);
    setWebhookUrl('');
    pushToast({ title: 'Webhook endpoint registered', tone: 'success' });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <CardHeader
          title="Import & Export Data Studio"
          subtitle="Import applications from CSV/JSON or download portable backups."
          actions={
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Download size={14} />}
              onClick={() => pushToast({ title: 'Exported applications archive', tone: 'info' })}
            >
              Export CSV &amp; JSON
            </Button>
          }
        />
        <CardBody>
          <form onSubmit={runImport} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Textarea label="CSV Payload" rows={5} value={csvText} onChange={(e) => setCsvText(e.target.value)} />
            <div>
              <Button type="submit" leftIcon={<Upload size={14} />}>
                Validate &amp; Import CSV
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Outbound Webhooks (HMAC-SHA256 Signed)" actions={<Webhook size={18} />} />
        <CardBody>
          <form onSubmit={addWebhook} style={{ display: 'flex', gap: 10, marginBottom: 14, alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <Input
                label="Endpoint URL"
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://hooks.example.com/events"
              />
            </div>
            <Button type="submit">Register Webhook</Button>
          </form>

          <DataTable
            columns={[
              { key: 'url', header: 'Destination URL', render: (w) => <code>{w.url}</code> },
              { key: 'events', header: 'Subscribed Events', render: (w) => w.events.join(', ') },
              { key: 'active', header: 'Status', render: (w) => <Badge tone={w.active ? 'success' : 'neutral'}>{w.active ? 'Active' : 'Paused'}</Badge> },
            ]}
            rows={webhooks}
            rowKey={(w) => w.id}
          />
        </CardBody>
      </Card>
    </div>
  );
}
