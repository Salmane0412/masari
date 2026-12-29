package app.masari.lock

import android.text.InputType

/** Copie à la main : une lettre à la fois. Refuse le collage, les mots proposés par le clavier et l'écriture par glissement. */
object MainSeule {
    /** « Mot de passe visible » : le clavier n'affiche pas de suggestions et ne corrige pas. */
    const val TYPE = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE or
        InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS or InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
    private val LAM_ALIF = setOf("لا", "لأ", "لإ", "لآ")   // une seule touche sur les claviers arabes

    /** Vrai si le passage de `avant` à `apres` ajoute au plus une lettre ; effacer est toujours permis. */
    fun ok(avant: String, apres: String): Boolean {
        val d = avant.commonPrefixWith(apres).length
        val f = avant.substring(d).commonSuffixWith(apres.substring(d)).length
        val ajout = apres.substring(d, apres.length - f)
        return ajout.length <= 1 || ajout in LAM_ALIF
    }
}
