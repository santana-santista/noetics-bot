
const { Events } = require('discord.js');
const staffManager = require('../../systems/staffLogs/staffManager');

module.exports = {
    name: Events.GuildMemberUpdate,
    once: false,

    async execute(client, oldMember, newMember) {
        try {
            const oldRoles = staffManager.getStaffRoles(oldMember);
            const newRoles = staffManager.getStaffRoles(newMember);

            const gainedRoles = newRoles.filter(
                roleId => !oldRoles.includes(roleId)
            );

            const lostRoles = oldRoles.filter(
                roleId => !newRoles.includes(roleId)
            );

            if (gainedRoles.length === 0 && lostRoles.length === 0) {
                return;
            }

            const oldStaff = oldRoles.length > 0;
            const newStaff = newRoles.length > 0;

            if (!oldStaff && newStaff) {
                return await staffManager.sendStaffLog(newMember.guild, {
                    member: newMember,
                    action: 'ENTRADA NA EQUIPE',
                    description: 'O membro entrou para a equipe do NOETICS.',
                    roleName: staffManager.getRoleNames(
                        newMember.guild,
                        gainedRoles
                    ).join(', ')
                });
            }

            if (oldStaff && !newStaff) {
                return await staffManager.sendStaffLog(newMember.guild, {
                    member: newMember,
                    action: 'SAÍDA DA EQUIPE',
                    description: 'O membro perdeu todos os cargos da equipe.',
                    roleName: staffManager.getRoleNames(
                        oldMember.guild,
                        lostRoles
                    ).join(', ')
                });
            }

            if (gainedRoles.length > 0) {
                await staffManager.sendStaffLog(newMember.guild, {
                    member: newMember,
                    action: 'PROMOÇÃO',
                    description: 'O membro recebeu um novo cargo da equipe.',
                    roleName: staffManager.getRoleNames(
                        newMember.guild,
                        gainedRoles
                    ).join(', ')
                });
            }

            if (lostRoles.length > 0) {
                await staffManager.sendStaffLog(newMember.guild, {
                    member: newMember,
                    action: 'REBAIXAMENTO',
                    description: 'O membro perdeu um cargo da equipe.',
                    roleName: staffManager.getRoleNames(
                        oldMember.guild,
                        lostRoles
                    ).join(', ')
                });
            }

        } catch (error) {
            console.error(
                '[STAFF LOGS] Erro ao monitorar alteração de cargos:',
                error
            );
        }
    }
};
