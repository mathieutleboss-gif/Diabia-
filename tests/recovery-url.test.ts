import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {isRecoveryPage,readRecoveryLink,recoveryDestination} from '../lib/auth/recovery';
test('les routes de récupération sont publiques sans ouvrir les autres routes',()=>{assert.ok(isRecoveryPage('/account/reset-password/'));assert.ok(isRecoveryPage('/account/callback'));assert.equal(isRecoveryPage('/account'),false);assert.equal(isRecoveryPage('/account/reset-password/extra'),false);});
test('un lien redirigé à la racine conserve ses paramètres pour le callback',()=>{assert.equal(recoveryDestination(new URL('https://example.test/?code=fictif')),'/account/callback/?code=fictif');assert.equal(recoveryDestination(new URL('https://example.test/#token_hash=fictif&type=recovery')),'/account/reset-password/#token_hash=fictif&type=recovery');assert.equal(recoveryDestination(new URL('https://example.test/dashboard/')),null);});
test('une erreur Supabase à la racine rejoint la page qui explique le lien expiré',()=>{assert.equal(recoveryDestination(new URL('https://example.test/#error=access_denied&error_code=otp_expired')),'/account/callback/#error=access_denied&error_code=otp_expired');});
test('le fragment est accepté et les paramètres incohérents ou expirés sont refusés',()=>{assert.equal(readRecoveryLink(new URL('https://example.test/#token_hash=fictif&type=recovery')).token_hash,'fictif');assert.equal(readRecoveryLink(new URL('https://example.test/#access_token=synthetic&type=recovery')).recovery_access_token,'synthetic');for(const path of ['/?error=expired','/#error=expired','/','/?code=a&code=b','/?token_hash=a&type=signup','/#access_token=old&type=signup','/?access_token=unsafe&type=recovery','/#access_token=a&access_token=b&type=recovery','/?code=a&token_hash=b&type=recovery'])assert.ok(readRecoveryLink(new URL('https://example.test'+path)).error);});

test('une erreur fournisseur, deux types ou une preuve en query rendent le lien invalide',()=>{
 for(const path of ['/?error_code=otp_expired&code=ancien','/?type=signup#type=recovery&access_token=fictif','/?refresh_token=fictif&code=ancien','/?code=premier#code=second']){
  assert.ok(readRecoveryLink(new URL(path,'https://exemple.test')).error);
 }
});
