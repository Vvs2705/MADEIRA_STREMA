/**
 * Test seed data for development
 * Run: npx ts-node lib/seed-products.ts (or call via API manually)
 */

export const SEED_PRODUCTS = [
  {
    name: 'Pallet Euro 120x80cm',
    sku: 'PAL-EURO-120-01',
    description: 'Pallet europeu padrão. Madeira de pinho tratada em autoclave.',
    category: 'VENDA',
    priceUnit: 25000, // R$ 250.00
    stock: 150,
    images: [
      'https://via.placeholder.com/600x400?text=Pallet+Euro+120x80',
    ],
  },
  {
    name: 'Pallet PBR 120x100cm',
    sku: 'PAL-PBR-120-02',
    description: 'Pallet PBR de madeira brutalizada, tipo "exportação".',
    category: 'VENDA',
    priceUnit: 30000, // R$ 300.00
    stock: 80,
    images: [
      'https://via.placeholder.com/600x400?text=Pallet+PBR+120x100',
    ],
  },
  {
    name: 'Pallet Meia Altura 100x120cm',
    sku: 'PAL-MEIA-100-03',
    description: 'Pallet de meia altura para produtos leves e armazenagem vertical.',
    category: 'VENDA',
    priceUnit: 45000, // R$ 450.00
    stock: 45,
    images: [
      'https://via.placeholder.com/600x400?text=Pallet+Meia+Altura',
    ],
  },
  {
    name: 'Aluguel Pallet Euro (30 dias)',
    sku: 'PAL-EURO-ALUGA-04',
    description: 'Aluguel de pallet europeu por período de 30 dias.',
    category: 'LOCACAO',
    priceUnit: 500, // R$ 5.00 base
    priceRent: 5000, // R$ 50.00 por 30 dias
    stock: 500,
    images: [
      'https://via.placeholder.com/600x400?text=Aluguel+Pallet+Euro',
    ],
  },
  {
    name: 'Serviço de Fabricação Customizada',
    sku: 'SRV-FABRIC-CUSTOM-05',
    description: 'Fabricação sob demanda de paletes com especificações personalizadas.',
    category: 'FABRICACAO',
    priceUnit: 100000, // R$ 1.000,00 base (orçamento sob demanda)
    stock: 999,
    images: [
      'https://via.placeholder.com/600x400?text=Fabricação+Customizada',
    ],
  },
  {
    name: 'Pallet Plástico Reutilizável',
    sku: 'PAL-PLAST-RUT-06',
    description: 'Pallet 100% plástico reutilizável, resistente a umidade e químicos.',
    category: 'VENDA',
    priceUnit: 80000, // R$ 800.00
    stock: 25,
    images: [
      'https://via.placeholder.com/600x400?text=Pallet+Plástico',
    ],
  },
  {
    name: 'Display Pallet para Comércio',
    sku: 'DISP-PAL-COME-07',
    description: 'Pallet de madeira com design especial para exibição em pontos de venda.',
    category: 'VENDA',
    priceUnit: 35000, // R$ 350.00
    stock: 60,
    images: [
      'https://via.placeholder.com/600x400?text=Display+Pallet',
    ],
  },
  {
    name: 'Caixa Pallet Fechada 120x100cm',
    sku: 'CAI-PAL-FECH-08',
    description: 'Caixa pallet de madeira com lateral e cobertura, para produtos frágeis.',
    category: 'VENDA',
    priceUnit: 55000, // R$ 550.00
    stock: 35,
    images: [
      'https://via.placeholder.com/600x400?text=Caixa+Pallet+Fechada',
    ],
  },
];

export async function seedProducts() {
  try {
    const response = await fetch('/api/products/seed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ products: SEED_PRODUCTS }),
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Seed failed');
    }
    
    return await response.json();
  } catch (error) {
    console.error('Seed error:', error);
    throw error;
  }
}
