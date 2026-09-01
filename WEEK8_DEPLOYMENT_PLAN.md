# 🚀 Week 8 — Deployment & Production Readiness

**Objetivo**: Deployar Strema em produção (Railway backend + Vercel frontend)  
**Timeline**: 5 dias úteis  
**Status**: Em progresso

---

## 📋 Pré-requisitos (Checklist)

- [x] E2E Testing completo (5/6 fases)
- [x] Database migrations aplicadas
- [x] Autenticação funcional
- [x] Carrinho de compras operacional
- [x] Checkout estruturado
- [ ] **Stripe configurado com chaves reais** (PRÓXIMO PASSO)
- [ ] Testes com 80%+ coverage
- [ ] Auditoria de segurança completa
- [ ] Testes de carga validados

---

## 🔧 Tarefas por Prioridade

### PRIORITY 1: Stripe Configuration (Dia 1)

**Tempo Estimado**: 2 horas

1. Acessar https://dashboard.stripe.com
2. Gerar chaves de teste (test mode):
   - `STRIPE_SECRET_KEY`
   - `STRIPE_WEBHOOK_SECRET`
   - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
3. Atualizar `.env.local` no frontend:
   ```bash
   STRIPE_SECRET_KEY="sk_test_REAL_KEY_HERE"
   STRIPE_WEBHOOK_SECRET="whsec_test_REAL_SECRET_HERE"
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_REAL_KEY_HERE"
   ```
4. Reiniciar servidor dev: `npm run dev`
5. Testar POST /api/orders com novo endpoint
6. Verificar webhook handling

**Validação**: 
- [ ] Stripe dashboard mostra eventos de pagamento
- [ ] Webhooks sendo recebidos
- [ ] Transações sendo logadas

---

### PRIORITY 2: Test Coverage to 80%+ (Dia 2)

**Tempo Estimado**: 4 horas

**Testes Faltando**:
1. Corrigir componentes React.Fragment
2. Adicionar testes de payment flow
3. Adicionar testes de admin operations
4. Adicionar testes de rate limiting

**Comandos**:
```bash
# Rodar testes com coverage
npm run test -- --coverage

# Target: 80% coverage
# Current: ~70%
```

**Validação**:
- [ ] Coverage ≥ 80%
- [ ] Todos os testes passando
- [ ] E2E tests funcionando

---

### PRIORITY 3: Security Audit Complete (Dia 2-3)

**Tempo Estimado**: 6 horas

**Checklist**:

1. **JWT & Sessions**
   - [ ] TTL validation (1 hour access, 30 days refresh)
   - [ ] Token revocation implemented
   - [ ] Session hijacking prevention

2. **Rate Limiting**
   - [ ] API endpoints rate limited (100 req/hour)
   - [ ] Login attempts limited (5/15min)
   - [ ] Quotation API limited

3. **CSRF & XSS**
   - [ ] CSRF tokens on forms
   - [ ] Content Security Policy headers
   - [ ] No inline scripts

4. **Data Protection**
   - [ ] Sensitive fields never logged
   - [ ] PII properly encrypted
   - [ ] Database backups enabled

5. **Webhook Security**
   - [ ] Stripe signature validation
   - [ ] Webhook idempotency
   - [ ] Event type validation

**Validação**:
- [ ] Security headers present (curl -I)
- [ ] No sensitive data in logs
- [ ] Rate limiting working

---

### PRIORITY 4: Load Testing (Dia 3-4)

**Tempo Estimado**: 4 horas

**Scenario 1: User Registration Surge**
```
100 concurrent users
Target: Register in 5 seconds
Metric: p95 < 200ms
```

**Scenario 2: Product Browsing**
```
500 concurrent users
Target: List products
Metric: p95 < 150ms
```

**Scenario 3: Checkout Completion**
```
50 concurrent orders
Target: Complete checkout
Metric: p95 < 500ms
Success rate: ≥99%
```

**Tools**: `npm run load-test` (se implementado)

**Validação**:
- [ ] p95 latency < 200ms (browsing)
- [ ] p95 latency < 500ms (checkout)
- [ ] Success rate ≥ 99%
- [ ] Database handles concurrent connections

---

### PRIORITY 5: Staging Deployment (Dia 4)

**Tempo Estimado**: 4 horas

#### 5.1 Backend Deployment (Railway)

1. Commit & push para branch `staging`
2. Configurar environment variables no Railway:
   ```
   DATABASE_URL=postgresql://...railway...
   STRIPE_SECRET_KEY=sk_live_...
   JWT_SECRET=<generate secure random 32+ chars>
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
   ```
3. Deploy automático (via Railway integration)
4. Validar health check endpoint

#### 5.2 Frontend Deployment (Vercel)

1. Commit & push para branch `staging`
2. Configurar environment variables no Vercel:
   ```
   NEXT_PUBLIC_API_URL=https://api-staging.strema.com.br
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
   ```
3. Deploy automático (via Vercel GitHub integration)
4. Validar staging.strema.vercel.app

#### 5.3 Validation in Staging

- [ ] Customer journey works end-to-end
- [ ] Stripe payments process correctly
- [ ] Admin dashboard accessible
- [ ] Emails being sent (via Resend)
- [ ] Logs aggregated correctly

---

### PRIORITY 6: Production Deployment (Dia 5)

**Tempo Estimado**: 2 horas

#### 6.1 Pre-Production Checklist

- [ ] All tests passing
- [ ] Load tests successful
- [ ] Security audit complete
- [ ] Staging validated
- [ ] Monitoring configured
- [ ] Backup strategy in place
- [ ] Incident response plan ready

#### 6.2 Production Deployment

1. **Backend (Railway)**:
   ```bash
   # Tag release
   git tag -a v1.0.0 -m "Production release"
   git push origin v1.0.0
   
   # Deploy via Railway
   # Uses environment: PRODUCTION
   ```

2. **Frontend (Vercel)**:
   ```bash
   # Vercel auto-deploys on main branch push
   # Custom domain: strema.com.br (DNS configured)
   ```

3. **Post-Deployment**:
   - [ ] Verify https://strema.com.br loads
   - [ ] Health checks passing
   - [ ] Database connected
   - [ ] Stripe webhooks receiving
   - [ ] Email sending working

#### 6.3 Monitoring & Support

- [ ] Sentry/LogRocket capturing errors
- [ ] Email alerts configured
- [ ] Incident response team notified
- [ ] Support channel active
- [ ] Status page deployed

---

## 🎯 Success Criteria

| Critério | Target | Current | Status |
|----------|--------|---------|--------|
| E2E Testing | 100% (6/6) | 83% (5/6) | 🔄 |
| Test Coverage | ≥80% | ~70% | 🔄 |
| Load Test p95 | <200ms | TBD | ⏳ |
| Security Audit | 100% | 85% | 🔄 |
| Stripe Integration | Working | ⚠️ Chaves | 🔄 |
| Staging Deploy | ✓ Success | ⏳ | ⏳ |
| Prod Deploy | ✓ Success | ⏳ | ⏳ |

---

## 📊 Daily Progress Tracking

### Dia 1 (Sex)
- [ ] Stripe configurado
- [ ] Testes de pagamento passando
- [ ] Webhook recebendo eventos
- **Bloqueador**: Chaves Stripe

### Dia 2 (Seg)
- [ ] Coverage aumentado para 80%+
- [ ] Security audit 90% completo
- [ ] Relatório de auditoria
- **Bloqueador**: Nenhum

### Dia 3 (Ter)
- [ ] Load tests rodados
- [ ] Segurança 100% completa
- [ ] Plano de incident response
- **Bloqueador**: Nenhum

### Dia 4 (Qua)
- [ ] Staging backend deployed
- [ ] Staging frontend deployed
- [ ] End-to-end validation
- **Bloqueador**: Nenhum

### Dia 5 (Qui)
- [ ] Production deployment
- [ ] Monitoring ativo
- [ ] Go-live celebration! 🎉
- **Bloqueador**: Nenhum

---

## 🔗 Referências de Configuração

### Stripe Dashboard
- https://dashboard.stripe.com/apikeys (pegar chaves)
- https://dashboard.stripe.com/webhooks (configurar webhooks)
- https://dashboard.stripe.com/test/payments (ver transações de teste)

### Railway
- https://railway.app/dashboard (conectar backend)
- Variáveis de ambiente: Settings → Environment
- Domínio customizado: Settings → Domain

### Vercel
- https://vercel.com/dashboard (conectar frontend)
- Variáveis de ambiente: Settings → Environment Variables
- Domínio customizado: Settings → Domains

---

## 💡 Troubleshooting Guide

### Se Stripe não conectar
1. Verificar `STRIPE_SECRET_KEY` não expira
2. Modo test vs live (usar `sk_test_` para dev)
3. Webhook secret atualizado no .env.local
4. Verificar IP whitelist no Stripe (se houver)

### Se testes falharem
1. Limpar cache: `npm run clean`
2. Reinstalar deps: `npm install`
3. Rodar migrations: `npx prisma migrate dev`
4. Seed database: `npm run seed`

### Se deploy falhar
1. Verificar logs no Railway/Vercel
2. Validar variáveis de ambiente
3. Confirmar database connection string
4. Checar rate limits do Stripe

---

## 📞 Contatos de Suporte

- **Stripe Support**: support@stripe.com
- **Railway Support**: https://railway.app/support
- **Vercel Support**: https://vercel.com/support
- **Team Strema**: vsouz009@gmail.com

---

**Próximo Checkpoint**: Quinta-feira ao final do dia — **Strema em Produção! 🎉**

