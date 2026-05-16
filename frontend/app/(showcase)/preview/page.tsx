'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowRight, Check, X, Clock, Zap, TrendingUp, Users, Shield, Package } from 'lucide-react';

export default function PreviewPage() {
  const [activeTab, setActiveTab] = useState<'antes' | 'depois' | 'dashboard' | 'portal'>('antes');

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      {/* Header */}
      <div className="max-w-6xl mx-auto mb-12">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-2">
            Madeireira Strema Platform
          </h1>
          <p className="text-xl text-slate-600">
            Transformação digital do processo de cotação e vendas
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-2 justify-center flex-wrap mb-8">
          {[
            { id: 'antes', label: '❌ Hoje (Manual)' },
            { id: 'depois', label: '✅ Com Strema' },
            { id: 'dashboard', label: '📊 Admin' },
            { id: 'portal', label: '👤 Cliente' },
          ].map((tab) => (
            <Button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              variant={activeTab === tab.id ? 'default' : 'outline'}
              className="transition-all"
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto">
        {/* ANTES */}
        {activeTab === 'antes' && (
          <div className="space-y-6">
            <Card className="border-2 border-red-200 bg-red-50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-red-700">
                  <X className="w-6 h-6" />
                  Processo Atual (Manual)
                </CardTitle>
                <CardDescription>Como funciona hoje</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Timeline */}
                <div className="space-y-4">
                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-red-500 text-white flex items-center justify-center font-bold">
                        1
                      </div>
                      <div className="w-1 h-20 bg-red-300 mt-2" />
                    </div>
                    <div className="pb-8">
                      <h3 className="font-bold text-slate-900">Cliente entra no site</h3>
                      <p className="text-sm text-slate-600">Site atual é confuso, não entende o que você vende</p>
                      <p className="text-xs text-red-600 font-semibold mt-2">⏱️ Tempo: 5 minutos</p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-red-500 text-white flex items-center justify-center font-bold">
                        2
                      </div>
                      <div className="w-1 h-20 bg-red-300 mt-2" />
                    </div>
                    <div className="pb-8">
                      <h3 className="font-bold text-slate-900">Cliente preenche formulário vago</h3>
                      <p className="text-sm text-slate-600">Escreve &quot;preciso de paletes&quot; sem especificar quantidade/tipo</p>
                      <p className="text-xs text-red-600 font-semibold mt-2">⏱️ Tempo: 3 minutos</p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-red-500 text-white flex items-center justify-center font-bold">
                        3
                      </div>
                      <div className="w-1 h-20 bg-red-300 mt-2" />
                    </div>
                    <div className="pb-8">
                      <h3 className="font-bold text-slate-900">Vendedor recebe email</h3>
                      <p className="text-sm text-slate-600">Email vai para spam, ou vendedor está em reunião</p>
                      <p className="text-xs text-red-600 font-semibold mt-2">⏱️ Tempo: 30 minutos</p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-red-500 text-white flex items-center justify-center font-bold">
                        4
                      </div>
                      <div className="w-1 h-20 bg-red-300 mt-2" />
                    </div>
                    <div className="pb-8">
                      <h3 className="font-bold text-slate-900">Vendedor faz cotação manual</h3>
                      <p className="text-sm text-slate-600">Abre planilha, calcula preço, procura frete, tira screenshot</p>
                      <p className="text-xs text-red-600 font-semibold mt-2">⏱️ Tempo: 2-3 horas</p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-red-500 text-white flex items-center justify-center font-bold">
                        5
                      </div>
                      <div className="w-1 h-20 bg-red-300 mt-2" />
                    </div>
                    <div className="pb-8">
                      <h3 className="font-bold text-slate-900">Vendedor envia cotação por email</h3>
                      <p className="text-sm text-slate-600">Cliente não recebe (spam), ou já comprou de concorrente</p>
                      <p className="text-xs text-red-600 font-semibold mt-2">⏱️ Tempo: 30 minutos</p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-red-500 text-white flex items-center justify-center font-bold">
                        ❌
                      </div>
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-lg">RESULTADO</h3>
                      <p className="text-sm text-slate-600 mt-1">
                        Cliente desistiu. Se não desistiu, paga por depósito (você não recebe confirmação).
                      </p>
                      <p className="text-xs text-red-600 font-semibold mt-2">⏱️ Total: 4-6 horas</p>
                      <p className="text-xs text-red-600 font-semibold mt-1">📊 Taxa de conversão: ~5%</p>
                    </div>
                  </div>
                </div>

                {/* Pain Points */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t">
                  <div className="p-3 bg-red-100 rounded">
                    <p className="font-semibold text-red-900">💸 Custo alto</p>
                    <p className="text-xs text-red-700">R$ 15k/mês só em vendedores</p>
                  </div>
                  <div className="p-3 bg-red-100 rounded">
                    <p className="font-semibold text-red-900">⏱️ Lento</p>
                    <p className="text-xs text-red-700">4-6h para responder</p>
                  </div>
                  <div className="p-3 bg-red-100 rounded">
                    <p className="font-semibold text-red-900">📉 Taxa baixa</p>
                    <p className="text-xs text-red-700">5% conversão máximo</p>
                  </div>
                  <div className="p-3 bg-red-100 rounded">
                    <p className="font-semibold text-red-900">🔗 Desconectado</p>
                    <p className="text-xs text-red-700">Vendas/produção/logística</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* DEPOIS */}
        {activeTab === 'depois' && (
          <div className="space-y-6">
            <Card className="border-2 border-green-200 bg-green-50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-green-700">
                  <Check className="w-6 h-6" />
                  Com Strema Platform
                </CardTitle>
                <CardDescription>Processo automatizado</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Timeline */}
                <div className="space-y-4">
                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center font-bold">
                        ⚡
                      </div>
                      <div className="w-1 h-20 bg-green-300 mt-2" />
                    </div>
                    <div className="pb-8">
                      <h3 className="font-bold text-slate-900">Cliente entra no site</h3>
                      <p className="text-sm text-slate-600">
                        Site profissional, mostra catálogo visual, tem chat ao vivo
                      </p>
                      <p className="text-xs text-green-600 font-semibold mt-2">⏱️ Tempo: 1 minuto</p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center font-bold">
                        ⚡
                      </div>
                      <div className="w-1 h-20 bg-green-300 mt-2" />
                    </div>
                    <div className="pb-8">
                      <h3 className="font-bold text-slate-900">Cliente faz cotação interativa</h3>
                      <p className="text-sm text-slate-600">
                        Seleciona tipo de palete, quantidade, insere CEP. Sistema mostra resultado em tempo real.
                      </p>
                      <p className="text-xs text-green-600 font-semibold mt-2">⏱️ Tempo: 30 segundos</p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center font-bold">
                        ⚡
                      </div>
                      <div className="w-1 h-20 bg-green-300 mt-2" />
                    </div>
                    <div className="pb-8">
                      <h3 className="font-bold text-slate-900">Sistema calcula automaticamente</h3>
                      <p className="text-sm text-slate-600">
                        Preço base + frete em tempo real (Melhor Envio API) + impostos
                      </p>
                      <p className="text-xs text-green-600 font-semibold mt-2">⏱️ Tempo: 0.5 segundos</p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center font-bold">
                        ⚡
                      </div>
                      <div className="w-1 h-20 bg-green-300 mt-2" />
                    </div>
                    <div className="pb-8">
                      <h3 className="font-bold text-slate-900">Cliente aprova cotação no portal</h3>
                      <p className="text-sm text-slate-600">
                        Clica &quot;Aprovar&quot; → vai direto para checkout com Stripe
                      </p>
                      <p className="text-xs text-green-600 font-semibold mt-2">⏱️ Tempo: 1 minuto</p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center font-bold">
                        ⚡
                      </div>
                      <div className="w-1 h-20 bg-green-300 mt-2" />
                    </div>
                    <div className="pb-8">
                      <h3 className="font-bold text-slate-900">Cliente paga seguro</h3>
                      <p className="text-sm text-slate-600">
                        PIX, cartão ou boleto. Pagamento validado automaticamente.
                      </p>
                      <p className="text-xs text-green-600 font-semibold mt-2">⏱️ Tempo: 2 minutos</p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center font-bold">
                        ⚡
                      </div>
                      <div className="w-1 h-20 bg-green-300 mt-2" />
                    </div>
                    <div className="pb-8">
                      <h3 className="font-bold text-slate-900">Equipe notificada automaticamente</h3>
                      <p className="text-sm text-slate-600">
                        Vendedor, Produção e Logística recebem no painel (não precisa email)
                      </p>
                      <p className="text-xs text-green-600 font-semibold mt-2">⏱️ Tempo: Instantâneo</p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center font-bold">
                        ✅
                      </div>
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-lg">RESULTADO</h3>
                      <p className="text-sm text-slate-600 mt-1">
                        Pedido confirmado, cliente vê rastreamento em tempo real, produção já começou.
                      </p>
                      <p className="text-xs text-green-600 font-semibold mt-2">⏱️ Total: 5 minutos (vs 4-6 horas)</p>
                      <p className="text-xs text-green-600 font-semibold mt-1">📊 Taxa de conversão: ~25%+ (vs 5%)</p>
                    </div>
                  </div>
                </div>

                {/* Benefits */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t">
                  <div className="p-3 bg-green-100 rounded">
                    <p className="font-semibold text-green-900">💰 Economia</p>
                    <p className="text-xs text-green-700">-R$ 12k/mês em vendedores</p>
                  </div>
                  <div className="p-3 bg-green-100 rounded">
                    <p className="font-semibold text-green-900">⚡ Rápido</p>
                    <p className="text-xs text-green-700">5min vs 4-6 horas</p>
                  </div>
                  <div className="p-3 bg-green-100 rounded">
                    <p className="font-semibold text-green-900">📈 Taxa</p>
                    <p className="text-xs text-green-700">25%+ conversão</p>
                  </div>
                  <div className="p-3 bg-green-100 rounded">
                    <p className="font-semibold text-green-900">🔗 Integrado</p>
                    <p className="text-xs text-green-700">Todos conectados</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ADMIN DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-6 h-6" />
                  Painel de Administração
                </CardTitle>
                <CardDescription>
                  Visão única de tudo que está acontecendo
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* KPIs */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      {
                        label: 'Vendas Hoje',
                        value: 'R$ 12.450',
                        change: '+15% vs ontem',
                        icon: '📊',
                      },
                      {
                        label: 'Pedidos Novos',
                        value: '8',
                        change: '+3 vs ontem',
                        icon: '📦',
                      },
                      {
                        label: 'Taxa Conversão',
                        value: '24%',
                        change: '+19% vs antes',
                        icon: '📈',
                      },
                      {
                        label: 'Tempo Médio',
                        value: '4 min',
                        change: '-99% de otimização',
                        icon: '⏱️',
                      },
                    ].map((kpi) => (
                      <div key={kpi.label} className="bg-gradient-to-br from-blue-50 to-blue-100 p-4 rounded-lg border border-blue-200">
                        <p className="text-2xl mb-2">{kpi.icon}</p>
                        <p className="text-sm text-slate-600">{kpi.label}</p>
                        <p className="text-2xl font-bold text-slate-900">{kpi.value}</p>
                        <p className="text-xs text-green-600 font-semibold mt-1">{kpi.change}</p>
                      </div>
                    ))}
                  </div>

                  {/* Quotations List */}
                  <div className="border rounded-lg overflow-hidden">
                    <div className="bg-slate-100 p-4 border-b">
                      <h3 className="font-bold text-slate-900">Cotações Pendentes de Aprovação</h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-slate-50 border-b">
                          <tr>
                            <th className="px-4 py-2 text-left text-sm font-semibold">Cliente</th>
                            <th className="px-4 py-2 text-left text-sm font-semibold">Produto</th>
                            <th className="px-4 py-2 text-left text-sm font-semibold">Qtd</th>
                            <th className="px-4 py-2 text-left text-sm font-semibold">Valor</th>
                            <th className="px-4 py-2 text-left text-sm font-semibold">Status</th>
                            <th className="px-4 py-2 text-left text-sm font-semibold">Ação</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[
                            {
                              client: 'João Paula (Varejo)',
                              product: 'Palete Plástico',
                              qty: '500',
                              value: 'R$ 8.500',
                              status: 'Aguardando Aprovação',
                              time: '2 min atrás',
                            },
                            {
                              client: 'Mariano Madeiras',
                              product: 'Palete Madeira',
                              qty: '200',
                              value: 'R$ 3.200',
                              status: 'Aguardando Aprovação',
                              time: '5 min atrás',
                            },
                            {
                              client: 'Construtora ABC',
                              product: 'Palete Pesado',
                              qty: '1000',
                              value: 'R$ 18.900',
                              status: 'Aguardando Aprovação',
                              time: '8 min atrás',
                            },
                          ].map((item, idx) => (
                            <tr key={idx} className="border-b hover:bg-blue-50">
                              <td className="px-4 py-3 text-sm">{item.client}</td>
                              <td className="px-4 py-3 text-sm font-medium">{item.product}</td>
                              <td className="px-4 py-3 text-sm">{item.qty}</td>
                              <td className="px-4 py-3 text-sm font-bold text-green-700">{item.value}</td>
                              <td className="px-4 py-3 text-sm">
                                <span className="bg-yellow-100 text-yellow-800 px-2 py-1 rounded text-xs font-semibold">
                                  {item.status}
                                </span>
                                <p className="text-xs text-slate-500 mt-1">{item.time}</p>
                              </td>
                              <td className="px-4 py-3 text-sm space-x-2">
                                <button className="bg-green-500 text-white px-3 py-1 rounded text-xs font-semibold hover:bg-green-600">
                                  ✓ Aprovar
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Orders in Progress */}
                  <div className="border rounded-lg overflow-hidden">
                    <div className="bg-slate-100 p-4 border-b">
                      <h3 className="font-bold text-slate-900">Pedidos em Andamento</h3>
                    </div>
                    <div className="p-4 space-y-3">
                      {[
                        {
                          id: '#001',
                          client: 'Cliente ABC',
                          status: 'Em Produção',
                          progress: 60,
                          dueDate: '17 de Maio',
                        },
                        {
                          id: '#002',
                          client: 'Cliente XYZ',
                          status: 'Aguardando Frete',
                          progress: 85,
                          dueDate: '16 de Maio',
                        },
                        {
                          id: '#003',
                          client: 'Cliente 123',
                          status: 'Enviado',
                          progress: 100,
                          dueDate: 'Hoje',
                        },
                      ].map((order) => (
                        <div key={order.id} className="border rounded p-3">
                          <div className="flex justify-between items-center mb-2">
                            <span className="font-bold text-slate-900">{order.id} - {order.client}</span>
                            <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                              {order.status}
                            </span>
                          </div>
                          <div className="w-full bg-slate-200 rounded h-2">
                            <div
                              className="bg-green-500 h-2 rounded"
                              style={{ width: `${order.progress}%` }}
                            />
                          </div>
                          <div className="flex justify-between mt-2 text-xs text-slate-600">
                            <span>{order.progress}% completo</span>
                            <span>📅 {order.dueDate}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* PORTAL CLIENTE */}
        {activeTab === 'portal' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Package className="w-6 h-6" />
                  Portal do Cliente
                </CardTitle>
                <CardDescription>
                  Autoatendimento 24/7 sem dependência de vendedor
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* Quotation Form */}
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-lg border border-blue-200">
                    <h3 className="font-bold text-slate-900 mb-4">Gerar Cotação em 30 segundos</h3>
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-sm font-semibold text-slate-700 block mb-1">
                            Tipo de Palete
                          </label>
                          <select className="w-full border rounded p-2 text-sm bg-white">
                            <option>Palete Madeira</option>
                            <option>Palete Plástico</option>
                            <option>Palete Pesado</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-sm font-semibold text-slate-700 block mb-1">
                            Quantidade
                          </label>
                          <input
                            type="number"
                            placeholder="500"
                            className="w-full border rounded p-2 text-sm"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-sm font-semibold text-slate-700 block mb-1">
                          CEP Entrega
                        </label>
                        <input
                          type="text"
                          placeholder="01310-100"
                          className="w-full border rounded p-2 text-sm"
                        />
                      </div>
                      <Button className="w-full bg-green-600 hover:bg-green-700">
                        🚀 Gerar Cotação Instantânea
                      </Button>
                    </div>
                  </div>

                  {/* Results Preview */}
                  <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-6 rounded-lg border border-green-200">
                    <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                      <Zap className="w-5 h-5 text-green-600" />
                      Resultado da Cotação
                    </h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between py-2 border-b">
                        <span>Preço Base (500 un)</span>
                        <span className="font-semibold">R$ 8.500</span>
                      </div>
                      <div className="flex justify-between py-2 border-b">
                        <span>Frete para SP (Melhor Envio)</span>
                        <span className="font-semibold">R$ 850</span>
                      </div>
                      <div className="flex justify-between py-2 border-b">
                        <span>Impostos</span>
                        <span className="font-semibold">R$ 0 (IE)</span>
                      </div>
                      <div className="flex justify-between py-3 bg-white p-3 rounded font-bold text-lg">
                        <span>TOTAL</span>
                        <span className="text-green-700">R$ 9.350</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-3">
                        ✓ Prazo de entrega: 5 dias úteis
                        ✓ Validade da cotação: 7 dias
                      </p>
                      <Button className="w-full bg-green-600 hover:bg-green-700 mt-3">
                        💳 Prosseguir para Checkout
                      </Button>
                    </div>
                  </div>

                  {/* Order History */}
                  <div className="border rounded-lg overflow-hidden">
                    <div className="bg-slate-100 p-4 border-b">
                      <h3 className="font-bold text-slate-900">Meus Pedidos</h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-slate-50 border-b">
                          <tr>
                            <th className="px-4 py-2 text-left text-sm font-semibold">Pedido</th>
                            <th className="px-4 py-2 text-left text-sm font-semibold">Data</th>
                            <th className="px-4 py-2 text-left text-sm font-semibold">Status</th>
                            <th className="px-4 py-2 text-left text-sm font-semibold">Rastrear</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[
                            {
                              id: '#001',
                              date: '10 Maio',
                              status: 'Enviado',
                              icon: '🚚',
                            },
                            {
                              id: '#002',
                              date: '08 Maio',
                              status: 'Entregue',
                              icon: '✅',
                            },
                            {
                              id: '#003',
                              date: '05 Maio',
                              status: 'Entregue',
                              icon: '✅',
                            },
                          ].map((order) => (
                            <tr key={order.id} className="border-b hover:bg-blue-50">
                              <td className="px-4 py-3 text-sm font-medium">{order.id}</td>
                              <td className="px-4 py-3 text-sm">{order.date}</td>
                              <td className="px-4 py-3 text-sm">
                                <span className="flex items-center gap-2">
                                  <span>{order.icon}</span>
                                  {order.status}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-sm">
                                <button className="text-blue-600 underline hover:text-blue-800">
                                  Ver Rastreamento →
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* CTA Footer */}
      <div className="max-w-6xl mx-auto mt-12 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg p-8 text-center">
        <h2 className="text-2xl font-bold mb-2">
          Pronto para transformar sua empresa?
        </h2>
        <p className="mb-6 text-blue-100">
          MVP entregue em 8 semanas. ROI 60-70x. Garantido.
        </p>
        <div className="flex gap-3 justify-center flex-wrap">
          <Button className="bg-white text-blue-600 hover:bg-slate-100 font-bold">
            📋 Ver Proposta Completa
          </Button>
          <Button className="bg-blue-500 hover:bg-blue-700 text-white font-bold">
            📞 Agendar Demo
          </Button>
        </div>
      </div>
    </div>
  );
}
