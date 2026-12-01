export const shopItems = [
    {
        id: 'extra_work',
        name: 'Turno de trabajo adicional',
        price: 5000,
        description: 'Permite 1 uso adicional del comando `/work`.',
        type: 'consumable',
        maxQuantity: 5,
cooldown: 86400000,
        effect: {
            type: 'command_boost',
            command: 'work',
            uses: 1
        }
    },
    {
        id: 'bank_upgrade_1',
        name: 'Actualización bancaria I',
        price: 15000,
        description: 'Aumenta la capacidad bancaria y permite depositar más fondos.',
        type: 'upgrade',
        maxLevel: 5,
        effect: {
            type: 'bank_capacity',
            multiplier: 1.5
        }
    },
    {
        id: 'diamond_pickaxe',
        name: 'Pico de diamante',
        price: 50000,
        description: 'Aumenta el rendimiento de `/mine`',
        type: 'tool',
        durability: 100,
        effect: {
            type: 'mining_yield',
            multiplier: 2.0
        }
    },
    {
        id: 'premium_role',
        name: 'Rol de servidor premium',
        price: 15000,
        description: 'Un rol especial que otorga un color elegante y una bonificación diaria del 10 %.',
        type: 'role',
roleId: null,
        effect: {
            type: 'daily_bonus',
            multiplier: 1.1
        }
    },
    {
        id: 'lucky_clover',
        name: 'trébol de la suerte',
        price: 10000,
        description: '',
        type: 'consumable',
        maxQuantity: 10,
        effect: {
            type: 'gamble_boost',
            multiplier: 1.5,
            uses: 1
        }
    },
    {
        id: 'fishing_rod',
        name: 'caña de pescar',
        price: 5000,
        description: 'Utilizado para comandos de pesca.',
        type: 'tool',
        durability: 100,
        effect: {
            type: 'fishing_yield',
            multiplier: 1.0
        }
    },
    {
        id: 'pickaxe',
        name: 'pico',
        price: 7500,
        description: 'Utilizado para comandos de minería.',
        type: 'tool',
        durability: 100,
        effect: {
            type: 'mining_yield',
            multiplier: 1.2
        }
    },
    {
        id: 'laptop',
        name: 'Computadora portatil',
        price: 15000,
        description: 'Aumenta los ingresos laborales',
        type: 'tool',
        durability: 200,
        effect: {
            type: 'work_yield',
            multiplier: 1.5
        }
    },
    {
        id: 'lucky_charm',
        name: 'Amuleto de la suerte',
        price: 10000,
        description: 'Aumenta la suerte para los juegos de azar. Tiene 3 usos antes de ser consumido.',
        type: 'consumable',
        maxQuantity: 10,
        effect: {
            type: 'gamble_boost',
            multiplier: 1.3,
            uses: 3
        }
    },
    {
        id: 'bank_note',
        name: 'Billete de banco',
        price: 25000,
        description: 'Aumenta la capacidad bancaria en 10.000. Se puede comprar varias veces.',
        type: 'tool',
        durability: null,
        effect: {
            type: 'bank_capacity',
            increase: 10000
        }
    },
    {
        id: 'personal_safe',
        name: 'caja fuerte personal',
        price: 30000,
        description: 'Protege su dinero contra robos. Evita que otros te roben.',
        type: 'tool',
        durability: null,
        effect: {
            type: 'robbery_protection',
            protection: true
        }
    }
];

export function getItemById(itemId) {
    return shopItems.find(item => item.id === itemId);
}

export function getItemsByType(type) {
    return shopItems.filter(item => item.type === type);
}

export function getItemPrice(itemId) {
    const item = getItemById(itemId);
    return item ? item.price : 0;
}

export function validatePurchase(itemId, userData) {
    const item = getItemById(itemId);
    if (!item) {
        return { valid: false, reason: 'Item not found' };
    }

    const inventory = userData.inventory || {};
    const upgrades = userData.upgrades || {};

    if (item.type === 'consumable' && item.maxQuantity) {
        const currentQuantity = inventory[itemId] || 0;
        if (currentQuantity >= item.maxQuantity) {
            return {
                valid: false,
                reason: `You can only have a maximum of ${item.maxQuantity} ${item.name}s`
            };
        }
    }

    if (item.type === 'upgrade' && item.maxLevel) {

        if (upgrades[itemId]) {
            return {
                valid: false,
                reason: `You've already purchased ${item.name}`
            };
        }
    }

    if (item.type === 'tool') {

        const currentQuantity = inventory[itemId] || 0;
        if (itemId !== 'bank_note' && currentQuantity > 0) {
            return {
                valid: false,
                reason: `You already have a ${item.name}`
            };
        }
    }

    if (item.type === 'role' && item.roleId) {
        if (userData.roles?.includes(item.roleId)) {
            return {
                valid: false,
                reason: `You already have the ${item.name} role`
            };
        }
    }

    return { valid: true };
}
