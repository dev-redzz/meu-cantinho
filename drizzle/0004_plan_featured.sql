UPDATE "plans" SET "features" = "features" || '{"featured": true}'::jsonb WHERE "slug" = 'empresarial' AND NOT ("features" ? 'featured');--> statement-breakpoint
UPDATE "plans" SET "features" = "features" || '{"featured": false}'::jsonb WHERE NOT ("features" ? 'featured');
--> statement-breakpoint
UPDATE "plans" SET "description" = 'Para quem aluga com frequência: financeiro completo, contratos e página própria.' WHERE "slug" = 'profissional' AND "description" = 'Relatórios financeiros, contratos em PDF e página pública própria.';--> statement-breakpoint
UPDATE "plans" SET "description" = 'Para quem tem vários espaços: equipe, destaque no catálogo e planilhas.' WHERE "slug" = 'empresarial' AND "description" = 'Espaços ilimitados, equipe com permissões e relatórios avançados.';
