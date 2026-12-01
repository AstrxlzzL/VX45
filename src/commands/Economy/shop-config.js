import { SlashCommandBuilder } from 'discord.js';
import shopConfigSetrole from './modules/shop_config_setrole.js';

export default {
    slashOnly: true,
    data: new SlashCommandBuilder()
        .setName('shop-config')
        .setDescription('Configurar los ajustes de la tienda. (Se requiere Administrar servidor)')
        .addSubcommand(subcommand =>
            subcommand
                .setName('setrole')
                .setDescription('Establece el rol de Discord que se otorga cuando se compra el artículo de la tienda de roles premium.')
                .addRoleOption(option =>
                    option
                        .setName('role')
                        .setDescription('El rol a otorgar para compras de Roles Premium.')
                        .setRequired(true),
                ),
        ),

    async execute(interaction, config, client) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'setrole') {
            return shopConfigSetrole.execute(interaction, config, client);
        }
    },
};
