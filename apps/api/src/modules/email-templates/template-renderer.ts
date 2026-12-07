import { ValidationError } from '@jobtrack/shared';
import {
  EMAIL_TEMPLATE_CATALOG,
  TEMPLATE_BUILDERS,
} from './transactional-templates.js';
import type {
  EmailTemplateDescriptor,
  EmailTemplateId,
  EmailTemplateVariablesMap,
  RenderedEmailMessage,
} from './template.types.js';

export class EmailTemplateRenderer {
  listCatalog(): readonly EmailTemplateDescriptor[] {
    return EMAIL_TEMPLATE_CATALOG;
  }

  render<K extends EmailTemplateId>(
    templateId: K,
    variables: EmailTemplateVariablesMap[K],
  ): RenderedEmailMessage {
    const descriptor = EMAIL_TEMPLATE_CATALOG.find((item) => item.id === templateId);
    const builder = TEMPLATE_BUILDERS[templateId];
    if (!descriptor || !builder) {
      throw new ValidationError(`Unknown email template '${String(templateId)}'`);
    }

    const record = variables as unknown as Record<string, unknown>;
    const missing = descriptor.requiredFields.filter(
      (field) => record[field] === undefined || record[field] === null,
    );
    if (missing.length > 0) {
      throw new ValidationError(
        `Missing required variables for template '${templateId}': ${missing.join(', ')}`,
      );
    }

    const output = builder(variables);
    const warnings = this.lintRenderedEmail(output.subject, output.html, output.text);

    return {
      templateId,
      subject: output.subject,
      preheader: output.preheader,
      html: output.html,
      text: output.text,
      warnings,
    };
  }

  private lintRenderedEmail(subject: string, html: string, text: string): string[] {
    const warnings: string[] = [];
    if (subject.length > 110) {
      warnings.push('Subject exceeds 110 characters and may truncate in mobile clients.');
    }
    if (!text.trim()) {
      warnings.push('Plain-text fallback body is empty.');
    }
    if (html.includes('href="#"')) {
      warnings.push('One or more sanitized URLs fell back to "#" due to invalid protocol.');
    }
    return warnings;
  }
}
