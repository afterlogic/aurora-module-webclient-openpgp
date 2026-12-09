<script setup lang="ts">
import { t } from '@/commons/i18n/i18n'

import { useOpenPgpSettingsForm } from '../../composables/useOpenPgpSettingsForm'

const {
  enableOpenPgpInMail,
  rememberPassphrase,
  publicKeysFromThisDevice,
  privateKeysFromThisDevice,
  keysFromPersonalContacts,
  isMailAvailable,
  isTeamContactsAvailable,
  isSaving,
  save,
  showArmor,
  removeKeyFromThisDevice,
  removeKeyFromContacts,
  saveOwnKeyToTeamContact,
  exportAllPublicKeys,
  importKey,
  generateNewKey,
} = useOpenPgpSettingsForm()
</script>

<template>
  <div class="openpgp-settings">
    <div class="panel_top">
      <h2 class="settings_heading">{{ t('OPENPGPWEBCLIENT/HEADING_SETTINGS_TAB') }}</h2>
    </div>

    <div class="panel_center">
      <div class="fields">
        <div class="fieldset">
          <div v-show="isMailAvailable" class="row">
            <span class="value">
              <label class="custom_checkbox" :class="{ checked: enableOpenPgpInMail }">
                <span class="icon"></span>
                <input id="enableOpenPgpInMail" v-model="enableOpenPgpInMail" type="checkbox" />
              </label>{{ ' ' }}<label for="enableOpenPgpInMail">{{ t('OPENPGPWEBCLIENT/LABEL_ENABLE_OPENPGP') }}</label>
            </span>
          </div>
          <div v-show="isMailAvailable" class="row hint">
            <span class="value">{{ t('OPENPGPWEBCLIENT/INFO_ALLOW_AUTOSAVE') }}</span>
          </div>
          <div class="row">
            <span class="value">
              <label class="custom_checkbox" :class="{ checked: rememberPassphrase }">
                <span class="icon"></span>
                <input id="rememberPassphrase" v-model="rememberPassphrase" type="checkbox" />
              </label>{{ ' ' }}<label for="rememberPassphrase">{{ t('OPENPGPWEBCLIENT/LABEL_REMEMBER_PASSPHRASE') }}</label>
            </span>
          </div>
          <div class="row hint">
            <span class="value">{{ t('OPENPGPWEBCLIENT/INFO_REMEMBER_PASSPHRASE') }}</span>
          </div>
        </div>

        <div class="buttons">
          <span v-if="!isSaving" class="button" @click="save()">
            <span>{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span>
          </span>
          <span v-else class="button">
            <span>{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
          </span>
        </div>

        <div class="fieldset">
          <div class="row">
            <b class="value">{{ t('OPENPGPWEBCLIENT/LABEL_KEYS_FROM_THIS_DEVICE') }}</b>
          </div>

          <div v-if="isTeamContactsAvailable" class="row hint">
            <span class="value">{{ t('OPENPGPWEBCLIENT/LABEL_YOUR_KEYS_HINT') }}</span>
          </div>

          <div class="row keys_label">
            <span class="label">{{ t('OPENPGPWEBCLIENT/LABEL_PUBLIC_KEYS') }}</span>
            <span v-if="publicKeysFromThisDevice.length === 0" class="value">
              {{ t('OPENPGPWEBCLIENT/INFO_EMPTY_PUBLIC_KEYS') }}
            </span>
          </div>
          <div class="row folders items_list">
            <div v-for="entry in publicKeysFromThisDevice" :key="`public-${entry.user}`" class="item">
              <span class="title">
                <span class="controls">
                  <span
                    class="button subscribe subscribed"
                    :title="t('OPENPGPWEBCLIENT/ACTION_VIEW_KEY')"
                    @click="showArmor(entry.key)"
                  ></span>
                  <span
                    class="button delete"
                    :title="t('OPENPGPWEBCLIENT/ACTION_DELETE_KEY')"
                    @click="removeKeyFromThisDevice(entry.key)"
                  ></span>
                </span>
                <span class="name">
                  <span class="text">{{ entry.user }}</span>
                </span>
                <span
                  v-if="entry.isOwn"
                  class="buttons"
                  style="margin-left: 6px;"
                >
                  <span
                    v-if="!entry.hasOwnKeyFromTeamContacts"
                    class="button contour_button"
                    @click="saveOwnKeyToTeamContact(entry.key)"
                  >
                    <span>{{ t('OPENPGPWEBCLIENT/ACTION_SAVE_KEY_TO_MY_TEAM_CONTACT') }}</span>
                  </span>
                  <span
                    v-if="entry.hasOwnKeyFromTeamContacts && !entry.isSameKeyFromTeamContacts"
                    class="button contour_button"
                    @click="saveOwnKeyToTeamContact(entry.key)"
                  >
                    <span>{{ t('OPENPGPWEBCLIENT/ACTION_UPDATE_KEY_IN_MY_TEAM_CONTACT') }}</span>
                  </span>
                  <span
                    v-if="entry.hasOwnKeyFromTeamContacts && entry.isSameKeyFromTeamContacts"
                    class="hint"
                  >
                    {{ t('OPENPGPWEBCLIENT/INFO_OWN_KEY_IS_ALREADY_IN_TEAM_CONTACT') }}
                  </span>
                </span>
              </span>
            </div>
          </div>

          <div class="row keys_label">
            <span class="label">{{ t('OPENPGPWEBCLIENT/LABEL_PRIVATE_KEYS') }}</span>
            <span v-if="privateKeysFromThisDevice.length === 0" class="value">
              {{ t('OPENPGPWEBCLIENT/INFO_EMPTY_PRIVATE_KEYS') }}
            </span>
          </div>
          <div class="row folders items_list">
            <div v-for="entry in privateKeysFromThisDevice" :key="`private-${entry.user}`" class="item">
              <span class="title">
                <span class="controls">
                  <span
                    class="button subscribe subscribed"
                    :title="t('OPENPGPWEBCLIENT/ACTION_VIEW_KEY')"
                    @click="showArmor(entry.key)"
                  ></span>
                  <span
                    class="button delete"
                    :title="t('OPENPGPWEBCLIENT/ACTION_DELETE_KEY')"
                    @click="removeKeyFromThisDevice(entry.key)"
                  ></span>
                </span>
                <span class="name">
                  <span class="text">{{ entry.user }}</span>
                </span>
              </span>
            </div>
          </div>
        </div>

        <div class="fieldset">
          <div class="row">
            <b class="value">{{ t('OPENPGPWEBCLIENT/LABEL_PUBLIC_KEYS_FROM_PERSONAL_CONTACTS') }}</b>
          </div>
          <div v-show="keysFromPersonalContacts.length === 0" class="row keys_label">
            <span class="value">{{ t('OPENPGPWEBCLIENT/INFO_NO_PUBLIC_KEYS_FROM_PERSONAL_CONTACTS') }}</span>
          </div>
          <div class="folders items_list">
            <div v-for="entry in keysFromPersonalContacts" :key="`contact-${entry.user}`" class="item">
              <span class="title">
                <span class="controls">
                  <span
                    class="button subscribe subscribed"
                    :title="t('OPENPGPWEBCLIENT/ACTION_VIEW_KEY')"
                    @click="showArmor(entry.key)"
                  ></span>
                  <span
                    class="button delete"
                    :title="t('OPENPGPWEBCLIENT/ACTION_DELETE_KEY')"
                    @click="removeKeyFromContacts(entry.key)"
                  ></span>
                </span>
                <span class="name">
                  <span class="text">{{ entry.user }}</span>
                </span>
              </span>
            </div>
          </div>
        </div>

        <div class="buttons">
          <span class="button" @click="exportAllPublicKeys()">
            <span>{{ t('OPENPGPWEBCLIENT/ACTION_EXPORT_ALL_PUBLIC_KEYS') }}</span>
          </span>{{ ' ' }}<span class="button" @click="importKey()">
            <span>{{ t('OPENPGPWEBCLIENT/ACTION_IMPORT_KEY') }}</span>
          </span>{{ ' ' }}<span class="button" data-test-id="settings-openpgp-generate" @click="generateNewKey()">
            <span>{{ t('OPENPGPWEBCLIENT/ACTION_GENERATE_NEW_KEY') }}</span>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
