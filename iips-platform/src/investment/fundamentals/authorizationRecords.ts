/**
 * W05 — AUTHORIZATION RECORDS A RIGHTS DECLARATION MAY CITE.
 *
 * WHY THIS EXISTS. The ingestion CLI stamped every dataset it wrote with the same basis: the input directory it
 * read. That statement is true and it does not distinguish. It is the same for a bundle the operator admitted by
 * a recorded decision and for one he did not, so the manifest could not say WHICH decision admitted the data.
 * This module lets a rights declaration name the decision record, and checks the claim before it is written.
 *
 * WHAT A REFERENCE IS. It is a pointer from a dataset's rights declaration to the operator's own recorded
 * decision. It does not add a rights state: the declaration stays `OPERATOR_ASSERTED` and the dataset class stays
 * `OPERATOR_SUPPLIED`. It is not a verification of any third party's terms, it is not an approval, and it is not
 * evidence that anything was installed. Every record listed here says those things about itself.
 *
 * THE RULE. Admission is per exact digest. Both records say so: it is "not inherited by association, by issuer,
 * or by directory", and a restated or re-digested bundle needs a fresh declaration. So a record may be cited for
 * an input bundle only when the bundle's BYTES are the bytes the record admits: its input digest
 * (`computeInputDigest` over the files the run consumed) must be one the record establishes. A record
 * establishes an input digest in one of two ways:
 *
 * - `STATED` — the record states the input digest itself (the record of 2026-11-14, section 3.2);
 * - `LEDGER` — the record names the bundle's own ledger, `digests.json`, by Git blob, and that ledger gives the
 *   SHA-256 of every file the ingestion path reads (the record of 2026-11-13, sections 6.1 and 6.2, written
 *   before input digests existed).
 *
 * Where a record also states the DATASET VERSION that an admitted input, or an admitted set of inputs,
 * produces, the build must reproduce it. A different dataset digest is not the thing that was admitted.
 *
 * Nothing is matched by name, path, issuer or provider text. A bundle the record does not admit is refused, and
 * the run writes nothing.
 *
 * NOTHING IS CHOSEN. A reference lists every input bundle of the dataset that its record admits. A bundle that
 * two cited records admit is listed under both. References are kept in the order of the record list. So the
 * citation of a dataset is a function of its inputs and of WHICH records were named, and of nothing else.
 *
 * WHY THE LIST IS CLOSED. The admitted digests are transcribed here, once, from the records. They are not read
 * from the record's prose at run time, because a record also mentions digests it does not admit (the 2026-11-14
 * record quotes a historical host pin). Each record is pinned by the SHA-256 of its exact bytes, so a record
 * that has been edited is not the record listed here. `tests/investment/authorizationRecords.test.ts` proves the
 * transcription against the committed records and bundles: every stated digest and every restriction label
 * below is in the record's text, every `LEDGER` digest is recomputed from the ledger whose Git blob the record
 * names, and no digest the record states is missing without a stated reason.
 *
 * A new decision record is added by a new entry here, with its own test. That is deliberate: which decision
 * admitted a dataset is not something to infer.
 */
import { createHash } from 'node:crypto';

/** One input bundle a record admits, identified by the digest of its bytes. */
export interface AdmittedInput {
  /** What the record calls it. For people; it decides nothing. */
  readonly label: string;
  /** `computeInputDigest` of the admitted bytes. This, and nothing else, identifies the input. */
  readonly inputDigest: string;
  /** How the record establishes that digest: it states it, or it names the bundle ledger that gives it. */
  readonly establishedBy: 'STATED' | 'LEDGER';
  /**
   * The dataset versions the record states for this input ALONE. Empty when it states none. When it states
   * any, a build from this input alone must produce one of them.
   */
  readonly datasetVersionsAlone: readonly string[];
}

/** One dataset a record admits at an exact digest, with the inputs it is built from. */
export interface AdmittedDataset {
  readonly label: string;
  /** The admitted inputs this dataset is built from. A build from exactly these must produce `datasetVersion`. */
  readonly inputDigests: readonly string[];
  readonly datasetVersion: string;
}

/** One decision record of the operator, as far as a rights declaration may rely on it. */
export interface AuthorizationRecord {
  /** The decision identifier the record carries. Not invented here. */
  readonly decision: string;
  /** The decision date the record states, `YYYY-MM-DD`. */
  readonly decisionDate: string;
  /** Where the record is kept, relative to the repository root, `/`-separated. Never an absolute path. */
  readonly record: string;
  /** SHA-256 of the record's exact bytes. A file whose bytes differ is not this record. */
  readonly recordSha256: string;
  /** The operative words of the decision, quoted from the record. */
  readonly operativeText: string;
  /** The input bundles the record admits. */
  readonly admittedInputs: readonly AdmittedInput[];
  /** The datasets the record admits at an exact digest. */
  readonly admittedDatasets: readonly AdmittedDataset[];
  /** The restrictions of the record, by the labels the record itself uses. Named here, not restated. */
  readonly restrictions: readonly string[];
}

const REL_1_INPUT = 'sha256:da0253c8813952a2bfef281b253147a585385dd873be3d9b77a1a8f0662c300c';
const S4_R3_MARICO_INPUT = 'sha256:31d8e5039c502cae98e9c68f6d8fb47aaec44712f81c7005f5f9b8bd4d09c63d';
const S4_R3_KEC_INPUT = 'sha256:22ea501869731e52f734c765f933cce2637c7c6c00f2d9ada7d741b5b44c181a';
const P2_INFOSYS_INPUT = 'sha256:701e2d5c9c6b0794797a670378dacfa38ba9afd0b7d93e4f9f7c7f9a89856f11';
const P2_MARICO_INPUT = 'sha256:ddb1794701d880689a534b93885a83acf351ea0fbfcb9d6bed27c2df7b5b7253';
const P2_KEC_INPUT = 'sha256:fed8663adb02513fad9e47a3c824db734069c4b92dda89429efde175ef179f65';
const P3A_CHALET_INPUT = 'sha256:522524cfe09a804436336ea691769deed537715cb080445179b36da1246786a0';
const P3A_EIHOTEL_INPUT = 'sha256:9bfde90559142d2e13db4bd73b936d98903eb9206e64bdbed70ba545b4e94858';
const P3A_HYUNDAI_INPUT = 'sha256:460fb025d0f75fe761c345ce69a33d2425b67ebb3633c1dc89bd14626c1ce4c3';
const P3A_INDHOTEL_INPUT = 'sha256:00a21975e4e01fce09c1e62eca481325dd30b94e3abc8cefb708f2fa1d409e03';
const P3A_LEMONTREE_INPUT = 'sha256:d44431244db81541ce694517af3900a3da007b23e1b280fcda8084fe652051ad';
const P3A_MARUTI_INPUT = 'sha256:cf14422e045c934e2802201ee5a45146c85839977c77028d1c331581ca5e7d91';
const P3A_ROHLTD_INPUT = 'sha256:98bc22392b863ccdafef7dc27caf71d45664ac3cbbb149af21939a9ee3a0eadc';
const P3A_SINCLAIR_INPUT = 'sha256:c6913fadedc0ac6b7967a273908ab6a1fecc5a97be0e9bf61e8ce6d305eb975a';
const P3A_APOLLOHOSP_INPUT = 'sha256:dcc198c02adeea1e429003e38eb41c5c02a80f53da5b59bd78771facc57eec08';
const P3A_CIPLA_INPUT = 'sha256:cf4b8686579911719bf82bd5b9014cd396fb59c7b412528ebd8c9040457a52a2';
const P3A_DRREDDY_INPUT = 'sha256:8980feaccae5762d77d3417ff3452361552cf4497cbd0a41ded8f974d8ab5ca0';
const P3A_LALPATHLAB_INPUT = 'sha256:405cebcfb074e981c32b0a1a67f88fd312e4ef1fc67b6a1489fc26a6e65e4651';
const P3A_MAXHEALTH_INPUT = 'sha256:6b46b8718df2fe071690fa1c4f0f5abfb87356f33b5586c6d52f5b858a1efc3b';
const P3B_HCLTECH_INPUT = 'sha256:34b80686efb8eff21b0ce95d3367ae1686486029164b0acbc642881ccf863055';
const P3B_PERSISTENT_INPUT = 'sha256:9756d7b083950794a0ab22020ba5ec472a3b2e03b083cc172e6beaa94b2774c6';
const P3B_TECHM_INPUT = 'sha256:65128fcdb8ad2fa05c45871c3f56c79f3724c1a85ea4ed3cc776df363fd2562b';
const P3B_CUMMINS_INPUT = 'sha256:55a88bb33fea4603ec90eb5c1d2df6d6148f139f14d22e1c2770f8881c71adf7';
const P3B_SIEMENS_INPUT = 'sha256:8b64e5f2f99a241423cee901d71e4b82820c638377133c320a92e480981727f6';
const P3B_TCI_INPUT = 'sha256:cb8469dccf42bba4e5327dc8180137d943e08e326e078acdd7430e43250ab221';
const P3B_LICI_INPUT = 'sha256:a8d02612c7d02b8f6087cee17fb1be08db951bba5c81801b21b44cf6b332b312';
const P3B_ICICIGI_INPUT = 'sha256:95b486ebfa9825fe8010ed9bee7fd1deb9dadbaa91fd628148d47581719ef683';
const P3B_CESC_INPUT = 'sha256:ccdf8351c8795fc8bf40a1b4d2108b2b9e08c17a757ff98e67c2725e4d19a6fb';
const P3B_JSWENERGY_INPUT = 'sha256:399fe2724586ec1e6f2dde3041075ff3aca725c085f0b9f7ab9516ed7c1969cf';
const P3B_TORNTPOWER_INPUT = 'sha256:598e9ed32559bc4e835040139d16079a90060a3bb53bf4dcf47bbd547a5b832d';
const P3B_NATIONALUM_INPUT = 'sha256:0c2ef99fb240518fe21ebd10f445590ae76914b52d710ebe474765276b92fdd4';
const P3B_SAIL_INPUT = 'sha256:64d6436941591d9c98512a3e65e1a27a06add69a74fbc664bc60dc669103f1c9';
const P3B_SHREECEM_INPUT = 'sha256:cba04da65de15bfb3d2b91c189828662622d9d0f0204abe27c2bcf8b04f57efd';
const P3B_TATASTEEL_INPUT = 'sha256:47eb0dc7549bbb24a42b0d8a0fec3b5fadcd0f0b66b204ad4981592b916de9d8';
const P3B_ULTRACEMCO_INPUT = 'sha256:6a95c6db75ae957b7ba547f95cf3e743a40ffec2859f2c65f5fb9fe10e7dc8c0';
const P3B_VEDL_INPUT = 'sha256:4b0759b4311a41020973c0938fb45f5f38f3038a6454b92def2dad3f7aedb1ea';
const P3B_HDFCAMC_INPUT = 'sha256:6e00fb8ec5698bd47267f179da81eb6e47c353db88ce2fafcd76c716d37e23db';
const P3B_ANGELONE_INPUT = 'sha256:09cc2af5009b335b71c9c07e2bf2e3bfd84c0529d3445f46c86778e4847ab862';
const P3B_MOTILALOFS_INPUT = 'sha256:dcaa9f44544b9eb8c45570600d12971f5e2f88a5b840981ac8292ac0b36eefbc';
const P3B_NUVAMA_INPUT = 'sha256:34cc50bad5f5e86a3aa36e6ce471d1eb5a384294ceecdcfbeb30d0db39da25ef';
const P3B_AXISAMC_INPUT = 'sha256:94ba5c471116d3af9b72fefa506b2b1126f8c2bcb271b4ba8d135869567ff1fe';
const P3B_BARODABNP_INPUT = 'sha256:78a1f127182c8b3cf46e14743504c85e33ee8f13a65c7448d4cecc4e3cec0079';
const P3B_KOTAKAMC_INPUT = 'sha256:e1b0de00efe38fa740408f2d216260748fb39c43d986cba713ab8fb10d8345d9';
const P3B_SUNDARAMAMC_INPUT = 'sha256:20928c329e5e3ef7f0ffd9ef39410f02425239008a1bc60ec6bbb8d02969972a';
const P3B_TATAAMC_INPUT = 'sha256:0717ae1655e89e594e176b1a6ebd009094cc0bddef15598730e1455e2d2577ba';
const P3B_BHARTIARTL_INPUT = 'sha256:8bd22833067702456847c185c20d526c19137fa1d7dd74844f2eebcae4f199e7';
const P3B_IDEA_INPUT = 'sha256:a1a0d80c5e03fdf2d5bf76fa57a1d1a2eaf096c57518e8764a3e25fdf4588c56';
const P3B_TATACOMM_INPUT = 'sha256:b3d771e751ae4fc31f4729142a6ee492b5cb377009800dd036d0724c14caf70e';
const P3B_ONGC_INPUT = 'sha256:4b8597cf5afe48669f5db09516d4c813e5797f3ab5a476c3e8a08107979a17d1';
const P3B_OIL_INPUT = 'sha256:b4f7833fc6787f56d789599545c86769e1b2279704f13c2c5594dedf3b290c80';
const P3B_IOC_INPUT = 'sha256:df50a6efd93b38540bb02568c6b0ce1318115902c58c8f72118a53a7e6cee798';
const P3B_HDFCBANK_INPUT = 'sha256:47f2efbf9dcb9838f1a88a02a756b2110ec580df56cbb1dca8b688f43934e4b2';
const P3B_ICICIBANK_INPUT = 'sha256:862c3359057f97a3d8d924b287aa75751cad271a91d42001bd6e63ef92fa47db';
const P3B_SBIN_INPUT = 'sha256:b4bbc714ebbd9f16fd4d6d7ae39b738ab3f22c4f04d643c02986e8d53f7f1c6d';
const P3B_AUBANK_INPUT = 'sha256:83e3ad3cc88c902b870d361e155542cf77e138cc859bdf76e85a5758c228e2e1';

/**
 * The decision records this build knows. Order is the order of decision.
 *
 * `O3` of 2026-11-13 admits three bundles. Its section 8.4 says "The digests admitted by this decision are
 * exactly those recorded in §6.2 and §6.3". Section 6.2 is each bundle's ledger, named by Git blob in section
 * 6.1; the input digests below are computed from the file digests those ledgers give. Section 6.3 is the four
 * dataset versions. `O3` of 2026-11-14 states the three input digests of the refreshed candidate (section 3.2,
 * under its heading "Exact admitted identities and digests") and the candidate's dataset version (section 3.1).
 * The Infosys input is in both lists: the second record retains it unchanged and says it remains covered by the
 * first.
 */
const P3B_SUPP_APOLLOHOSP_INPUT = 'sha256:d5c368af7ef311371a9afcb1c2d6d9b367442535f3040310a8e798d973fb0b6a';
const P3B_SUPP_MAXHEALTH_INPUT = 'sha256:256b66d95e95106aa158fca1c480cf8b4ee3e245d103cd146c40596fed491e58';
const P3B_SUPP_HCLTECH_INPUT = 'sha256:c83be212e93251627de3756336f33f7e91158c3122876fc22286954f263f2b77';
const P3B_SUPP_PERSISTENT_INPUT = 'sha256:d11e48707d3ab4095333694c41f451c7d34f27e61487efa9b4ebee7fc749c9b8';
const P3B_SUPP_TECHM_INPUT = 'sha256:38f8e5e5ee520cc2258f4fcf3df8c5b9a466a0ab2b418cb5ee7f908bdb03fbd2';
const P3B_SUPP_CUMMINS_INPUT = 'sha256:a5711885d604a7a33e7bf769cd7a4042824a4aade45489b289bfcabb4344e175';
const P3B_SUPP_SIEMENS_INPUT = 'sha256:1f0b8d37b861d118472f0c19516eb78b1f4c93117df4bf91cc3f187aff21fa12';
const P3B_SUPP_TCI_INPUT = 'sha256:ee189c50e39f169f34426ad8c6dd0c413ca2658defc33e058a6bdd2fa4d04456';
const P3B_SUPP_LICI_INPUT = 'sha256:3f306bedf58869bff4f8c8898ef5177a58a6657c33cfd918f2bc2e7f841acd38';
const P3B_SUPP_ICICIGI_INPUT = 'sha256:0c2b7b288ce8068db685e9f4c7c530fa12c2c2610fa5d3a7a9a13db63acc7013';
const P3B_SUPP_CESC_INPUT = 'sha256:03b1ba381abd70d0b780a40c3231949a4bd2e6718eefda87613434b341e03bf1';
const P3B_SUPP_JSWENERGY_INPUT = 'sha256:f9ce4ec24124a851ff8c5cb749151e26f5819dc025d4ceac177d28c7398cbe52';
const P3B_SUPP_TORNTPOWER_INPUT = 'sha256:ef0f7fc31d86d5d664e72f9399151d5dd983fa1a603c1dbdff1c8b218d252f1b';
const P3B_SUPP_NATIONALUM_INPUT = 'sha256:f7a7a1655a241c11066532ce5d387f5433073a5b1e0c1d571d447fd9fd7395fa';
const P3B_SUPP_SAIL_INPUT = 'sha256:46eadae6c4ebe32e314313bed32cd78ccbcc47e6f149452df0ac33662cda7f7f';
const P3B_SUPP_SHREECEM_INPUT = 'sha256:5db61c417ff0817e6db5248adc47e25d344618c17381a6276b0cf54798427f6a';
const P3B_SUPP_TATASTEEL_INPUT = 'sha256:5541f372bea037a5efaadab2bf8895d204cc5192cb04ea045d1d193879aa6cc1';
const P3B_SUPP_ULTRACEMCO_INPUT = 'sha256:22794586263091fd9caa6677cc11fa9878a4b3039805971ceadd987573d534bb';
const P3B_SUPP_VEDL_INPUT = 'sha256:209c7d4e5ee0f2bb575c85fde24beab30f4aa2d2ae566fd043307c42281d9d93';
const P3B_SUPP_HDFCAMC_INPUT = 'sha256:a0eada8e038b5ba0fb2140a5b2e851a787120c8cb8cadffb11425db4bc38e00b';
const P3B_SUPP_ANGELONE_INPUT = 'sha256:42c81f70f72ea8cb6ed87a5cb4e0929afdcf819fc2ca42c81da768a53a2fa2bb';
const P3B_SUPP_MOTILALOFS_INPUT = 'sha256:0f0aa90626633e59b41972735b026c91764f1b8ad4ab967c2f59407e816ac379';
const P3B_SUPP_NUVAMA_INPUT = 'sha256:2e8ed88690725c358ec3c722e2d339f385666fb8bc3812a42b4b7ad584bc23f0';
const P3B_SUPP_BARODABNP_INPUT = 'sha256:24411f39175faaf6eb1560cb47047572eb2b88abd10df292ecbcab6bed64757e';
const P3B_SUPP_KOTAKAMC_INPUT = 'sha256:19426555885fdebd12b59dde1e8fcb6f362906e709c8711d4ffae39ad5b5c40e';
const P3B_SUPP_SUNDARAMAMC_INPUT = 'sha256:0197505eb73977c9b2a500923fa5b39b43411edf985783c650d3228f28b99123';
const P3B_SUPP_TATACOMM_INPUT = 'sha256:8f82a32690296cfa1f0e5f3cf9531e663fd106a0b03a2d325b65ede9251600ec';
const P3B_SUPP_OIL_INPUT = 'sha256:8017f9dacb20e556fabcb97d6bf1554991e53990571458bff15335e545ee0312';
const P3B_SUPP_SBIN_INPUT = 'sha256:666d29e34021d0bc7e7dd4928c18045c95ce6c628a1d880a80b99fd7787d7f87';

const P3B_SIEMENS_SA_SIEMENS_INPUT = 'sha256:6bbf8ad018e56aaf76b2915d67d031e57240dd245562c87b8560a67472f62858';

const P3B_AXISAMC_FY26_AXISAMC_INPUT = 'sha256:4898d7edbbfd14032d59cc0a0fa03ce70d2a99629bfe2d031a05b6f960e0d870';

const P3B_RATEGAIN_RATEGAIN_INPUT = 'sha256:22cb30ff3ff8bf1ab7289dbdc673e8c052cede81db9521481fea99c599343278';

const P3B_UTL_GERC_TORNTPOWER_INPUT = 'sha256:d170d131fc6ea04d7d6a08d8e40b9c71541f31ac3f385b09fc5adb841058d762';

const P3B_ALL_G1_VEDL_INPUT = 'sha256:abd3c2535d44f0e8f795981e03c9370768521f1b511d235421c4c34c92277b5d';


// P3B-COMBINED-53-HISTORY-BACKFILL-2026-12-26 backfilled annual-history bundles
const P3B_BF_CHALET_INPUT = 'sha256:c4760aac4a1ea573dbcb746e2dc69bd234305f4af15bbafc65284879d880dc1b';
const P3B_BF_INDHOTEL_INPUT = 'sha256:9922f7072cd1d299cbbd4d4b92d2ba97aa2cd40ca691e731f4ac6f8c52e30920';
const P3B_BF_MARUTI_INPUT = 'sha256:b86476e82784d595b530b19912974397f73bb3beae0b290d5ea0ad657c21de4d';
const P3B_BF_ROHLTD_INPUT = 'sha256:90ea41b4ac6d6791d23512d00751adb826628c96fa1dcaf66a28feb7e20cbdde';
const P3B_BF_SINCLAIR_INPUT = 'sha256:1f51f32724e5cd5ff3d81a5ee855a1ac8ed2d7d13477663ab6f2299a07f144d6';
const P3B_BF_CIPLA_INPUT = 'sha256:fc1c035722a96bf76b41972f087fdaaba6d0fc9d0437f7ef89e22a970748ab34';
const P3B_BF_DRREDDY_INPUT = 'sha256:15ce4d8d4b9303e77ef3a5bf49689f81c97b6a6bae1ae115efcdcc59df87cf4a';
const P3B_BF_LALPATHLAB_INPUT = 'sha256:44c4b9394f45c3f213cc0ca7ac4e1773e825a73baa3d9f5924fd3af6754494fa';
const P3B_BF_VEDL_INPUT = 'sha256:276c124b8664ec99a3b201757be86a0bc71127285036e07c27d0cb4a386dca4d';
const P3B_COMPLETE_TATAAMC_INPUT = 'sha256:5cf1fb314d20ef03363ef57517a761d24fb6a1c2678c39684a9f082780e5f233';
const P3B_ND_BHARTIARTL_INPUT = 'sha256:a553019aabb6e42b53b93316b5a6f644c6698d05ba194cf27af6116b0016f098';
const P3B_ND_IDEA_INPUT = 'sha256:a16e685639fe0e966bf29afc57406400336de1d3fb61652ddfd52cd796974e20';
const P3B_ND_ONGC_INPUT = 'sha256:caebb238e8263413505abfd633cfeb260b623d360c8404ded0b1f1c09de58036';
const P3B_55_HDFCLIFE_INPUT = 'sha256:d624646790dbb12127fa744c2216526327f8c637947aa120edcfebd74bc331b1';
const P3B_55_SBILIFE_INPUT = 'sha256:e891f97d410cc0ce2e1f767ceac98606aa6db318ba07457893261e5155992173';
const P3B_CA_DRREDDY_INPUT = 'sha256:84840b14ef9f0ec53305dda94e3fdff108880d7c0dbc5ca0b744fda3e106999b';
const P3B_CA_LALPATHLAB_INPUT = 'sha256:b71aef200412bd86ea7639f349c113f8b5c1785826e1bc499f02298bd6d654c1';
const P3B_CA_LICI_INPUT = 'sha256:4d2739e9f24ddb031a6c87313c1f243ec0b0fd08330cab6f3d849dbea6643083';
const P3B_CA_HDFCAMC_INPUT = 'sha256:c88f92c9b2252ebcafa613abfe16c47c93926d7dc143075204bacef49258acee';
const P3B_CA_VEDL_INPUT = 'sha256:9b4da1dabe08732dfdfd6c56deae8cda23333612c40b02e167001d20250cfa31';
const P3B_CA2_HDFCBANK_INPUT = 'sha256:a39b2bc1c56c7a6b8f2310a74954facc2baa54e9171230cfcda4345a44748e28';
const P3B_CA2_MOTILALOFS_INPUT = 'sha256:9d87a0a1a20ad53a1bc638bf4e2489d0ad96a539ab648d7de8c3daacf21722db';
const P3B_CA2_SIEMENS_INPUT = 'sha256:431314c70fa3095a8da5dcb72a194141f80a9222ea33aade5878b05cdc28a053';
const P3B_CA2_VEDL_INPUT = 'sha256:b666b25827a9f748315f9424c6c4065b8d1befc89f578e33a624988679b92ad8';
const P3B_BF_TATAAMC_INPUT = 'sha256:1995dc47146aa288c2fdde5fbcbdb54f7ff89ae3c4906417fe4443e09b8360aa';

export const AUTHORIZATION_RECORDS: readonly AuthorizationRecord[] = Object.freeze([
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-11-13',
    record: 'docs/integration/IID-O3-DATASET-ADMISSION-PA-DECISION-2026-11-13.md',
    recordSha256: '25d8ba88248c138ca41f82874dca10db4e8605cba19c690a7a8a3740b7ee55ca',
    operativeText: 'ADMITTED AS CANDIDATE INPUTS FOR LOCAL PERSONAL USE',
    admittedInputs: Object.freeze([
      Object.freeze({
        label: 'REL-1-INFOSYS-2026-11-06',
        inputDigest: REL_1_INPUT,
        establishedBy: 'LEDGER' as const,
        // `dataset/` and `dataset-v1/`, both listed for this bundle in section 6.3.
        datasetVersionsAlone: Object.freeze([
          'sha256:ca29c8357fd3ae87889af07b27ffc317f09745caaed870b287d7ca1f8fc6d71e',
          'sha256:9be1a83ef198393b97465e104bef9270287bdc01a400c140a9f70927cdfa96e0',
        ]),
      }),
      Object.freeze({
        label: 'WI7-CONSUMER-MARICO-2026-11-07',
        inputDigest: 'sha256:725e8eadc10b6d113ab069122f4728f2744773e8d62b187044c20a0aa1e2ad24',
        establishedBy: 'LEDGER' as const,
        datasetVersionsAlone: Object.freeze(['sha256:04c96303e269108803b2a5efef565eae2940ecb649b4f34998d01106a9cc6bd0']),
      }),
      Object.freeze({
        label: 'WI8-INDUSTRIALS-KEC-2026-11-07',
        inputDigest: 'sha256:6a62f071ae17c8873dc8c3a3706abadafc2c7bc827a72a7833e2ec460abd07c2',
        establishedBy: 'LEDGER' as const,
        datasetVersionsAlone: Object.freeze(['sha256:0df73eadcc3a751572ae03aa6d9711d94650fb2cb0567b990dc4242cf19782ab']),
      }),
    ]),
    // The record states a dataset for each bundle alone and none for several together.
    admittedDatasets: Object.freeze([]),
    restrictions: Object.freeze([
      'Single user',
      'Local host only',
      'Personal investment analysis only',
      'No production',
      'No SaaS',
      'No redistribution',
      'No re-licensing',
      'Not transferable',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-11-14',
    record: 'docs/integration/IID-O3-S4-R3-READMISSION-PA-DECISION-2026-11-14.md',
    recordSha256: 'ab476ecb195b6081296c85f0fe4b34670ee1857b2c6fb8d8bd66d82be2e4daed',
    operativeText: 'O3 — ADMITTED for local personal investment analysis.',
    admittedInputs: Object.freeze([
      Object.freeze({
        label: 'Original Infosys input retained',
        inputDigest: REL_1_INPUT,
        establishedBy: 'STATED' as const,
        datasetVersionsAlone: Object.freeze([]),
      }),
      Object.freeze({
        label: 'Refreshed Marico successor',
        inputDigest: S4_R3_MARICO_INPUT,
        establishedBy: 'STATED' as const,
        datasetVersionsAlone: Object.freeze([]),
      }),
      Object.freeze({
        label: 'Refreshed KEC successor',
        inputDigest: S4_R3_KEC_INPUT,
        establishedBy: 'STATED' as const,
        datasetVersionsAlone: Object.freeze([]),
      }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'S4-R3 candidate dataset',
        inputDigests: Object.freeze([REL_1_INPUT, S4_R3_MARICO_INPUT, S4_R3_KEC_INPUT]),
        datasetVersion: 'sha256:bdfb2527389d1e9701dd87125f053ee6197e286fa7602bc6a558e4c7fee0504b',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-25',
    record: 'docs/integration/IID-O3-P2-THREE-ISSUER-REFRESH-PA-DECISION-2026-12-25.md',
    recordSha256: 'ae04584ee9636769c5292671615cb5a8851a0514a0fa5ca860e1042e127b6e4f',
    operativeText: 'O3 — ADMITTED for local personal investment analysis.',
    admittedInputs: Object.freeze([
      Object.freeze({
        label: 'P2 Infosys refresh',
        inputDigest: P2_INFOSYS_INPUT,
        establishedBy: 'STATED' as const,
        datasetVersionsAlone: Object.freeze([]),
      }),
      Object.freeze({
        label: 'P2 Marico refresh',
        inputDigest: P2_MARICO_INPUT,
        establishedBy: 'STATED' as const,
        datasetVersionsAlone: Object.freeze([]),
      }),
      Object.freeze({
        label: 'P2 KEC refresh',
        inputDigest: P2_KEC_INPUT,
        establishedBy: 'STATED' as const,
        datasetVersionsAlone: Object.freeze([]),
      }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P2 three-issuer V5 candidate dataset',
        inputDigests: Object.freeze([P2_INFOSYS_INPUT, P2_MARICO_INPUT, P2_KEC_INPUT]),
        datasetVersion: 'sha256:295ae099d9a541c84f392c2c24dfd7fe0215850795ad6e8521b452e8d0a72cf6',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-25',
    record: 'docs/integration/IID-O3-P3A-COMBINED-16-PA-DECISION-2026-12-25.md',
    recordSha256: '7b7e9532dd5d98efcbaf6ab4b06c4457f598b00a83f7aefb4fae6304d79578f6',
    operativeText: 'O3 — ADMITTED for local personal investment analysis.',
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'P2 Infosys refresh', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'P2 Marico refresh', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'P2 KEC refresh', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'PR-3A-2 Chalet Hotels', inputDigest: P3A_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'PR-3A-2 EIH Limited', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'PR-3A-2 Hyundai Motor India', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'PR-3A-2 Indian Hotels', inputDigest: P3A_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'PR-3A-2 Lemon Tree Hotels', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'PR-3A-2 Maruti Suzuki', inputDigest: P3A_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'PR-3A-2 Royal Orchid Hotels', inputDigest: P3A_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'PR-3A-2 Sinclairs Hotels', inputDigest: P3A_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'PR-3A-3 Apollo Hospitals', inputDigest: P3A_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'PR-3A-3 Cipla', inputDigest: P3A_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'PR-3A-3 Dr Reddys Labs', inputDigest: P3A_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'PR-3A-3 Dr Lal PathLabs', inputDigest: P3A_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'PR-3A-3 Max Healthcare', inputDigest: P3A_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3A combined 16-issuer V5 candidate dataset',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3A_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3A_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3A_MARUTI_INPUT,
          P3A_ROHLTD_INPUT,
          P3A_SINCLAIR_INPUT,
          P3A_APOLLOHOSP_INPUT,
          P3A_CIPLA_INPUT,
          P3A_DRREDDY_INPUT,
          P3A_LALPATHLAB_INPUT,
          P3A_MAXHEALTH_INPUT,
        ]),
        datasetVersion: 'sha256:56c7b714f08177bb4bc9f2efe86c692170602dc1a85514bfa294907dafb1bcf9',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-25',
    record: 'docs/integration/IID-O3-P3B-COMBINED-42-PA-DECISION-2026-12-25.md',
    recordSha256: '47fde334facee75dea2b651da915decb043ca6553422caa2245ee6c3298e4bdc',
    operativeText: 'O3 — ADMITTED for local personal investment analysis.',
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3A_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3A_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3A_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3A_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3A_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3A_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3A_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3A_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3A_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3A_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B combined 42-issuer V5 candidate dataset',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3A_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3A_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3A_MARUTI_INPUT,
          P3A_ROHLTD_INPUT,
          P3A_SINCLAIR_INPUT,
          P3A_APOLLOHOSP_INPUT,
          P3A_CIPLA_INPUT,
          P3A_DRREDDY_INPUT,
          P3A_LALPATHLAB_INPUT,
          P3A_MAXHEALTH_INPUT,
          P3B_HCLTECH_INPUT,
          P3B_PERSISTENT_INPUT,
          P3B_TECHM_INPUT,
          P3B_CUMMINS_INPUT,
          P3B_SIEMENS_INPUT,
          P3B_TCI_INPUT,
          P3B_LICI_INPUT,
          P3B_ICICIGI_INPUT,
          P3B_CESC_INPUT,
          P3B_JSWENERGY_INPUT,
          P3B_TORNTPOWER_INPUT,
          P3B_NATIONALUM_INPUT,
          P3B_SAIL_INPUT,
          P3B_SHREECEM_INPUT,
          P3B_TATASTEEL_INPUT,
          P3B_ULTRACEMCO_INPUT,
          P3B_VEDL_INPUT,
          P3B_HDFCAMC_INPUT,
          P3B_ANGELONE_INPUT,
          P3B_MOTILALOFS_INPUT,
          P3B_NUVAMA_INPUT,
          P3B_AXISAMC_INPUT,
          P3B_BARODABNP_INPUT,
          P3B_KOTAKAMC_INPUT,
          P3B_SUNDARAMAMC_INPUT,
          P3B_TATAAMC_INPUT,
        ]),
        datasetVersion: 'sha256:8972d9e8c74b549debe68bab65c05587ee05a74e93c51aaaace09fc75bc5baa0',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-25',
    record: 'docs/integration/IID-O3-P3B-COMBINED-48-PA-DECISION-2026-12-25.md',
    recordSha256: 'b6b984c2c5c5cba03a03ae853d3b00b94a41359dbf050ab1493c9a1d1fa15a11',
    operativeText: 'O3 — ADMITTED for local personal investment analysis.',
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3A_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3A_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3A_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3A_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3A_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3A_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3A_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3A_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3A_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3A_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B combined 48-issuer V5 candidate dataset',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3A_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3A_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3A_MARUTI_INPUT,
          P3A_ROHLTD_INPUT,
          P3A_SINCLAIR_INPUT,
          P3A_APOLLOHOSP_INPUT,
          P3A_CIPLA_INPUT,
          P3A_DRREDDY_INPUT,
          P3A_LALPATHLAB_INPUT,
          P3A_MAXHEALTH_INPUT,
          P3B_HCLTECH_INPUT,
          P3B_PERSISTENT_INPUT,
          P3B_TECHM_INPUT,
          P3B_CUMMINS_INPUT,
          P3B_SIEMENS_INPUT,
          P3B_TCI_INPUT,
          P3B_LICI_INPUT,
          P3B_ICICIGI_INPUT,
          P3B_CESC_INPUT,
          P3B_JSWENERGY_INPUT,
          P3B_TORNTPOWER_INPUT,
          P3B_NATIONALUM_INPUT,
          P3B_SAIL_INPUT,
          P3B_SHREECEM_INPUT,
          P3B_TATASTEEL_INPUT,
          P3B_ULTRACEMCO_INPUT,
          P3B_VEDL_INPUT,
          P3B_HDFCAMC_INPUT,
          P3B_ANGELONE_INPUT,
          P3B_MOTILALOFS_INPUT,
          P3B_NUVAMA_INPUT,
          P3B_AXISAMC_INPUT,
          P3B_BARODABNP_INPUT,
          P3B_KOTAKAMC_INPUT,
          P3B_SUNDARAMAMC_INPUT,
          P3B_TATAAMC_INPUT,
          P3B_BHARTIARTL_INPUT,
          P3B_IDEA_INPUT,
          P3B_TATACOMM_INPUT,
          P3B_ONGC_INPUT,
          P3B_OIL_INPUT,
          P3B_IOC_INPUT,
        ]),
        datasetVersion: 'sha256:5172ae99ba0fee48a0aefd0adb8744a55eff3d30f05d140ce3b8da08c2ef4b1b',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-25',
    record: 'docs/integration/IID-O3-P3B-COMBINED-52-PA-DECISION-2026-12-25.md',
    recordSha256: '0f4e387769e93b3f297d68db21f8f7fadceee0938f3ce678476ee1db68eb9929',
    operativeText: 'O3 — ADMITTED for local personal investment analysis.',
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3A_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3A_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3A_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3A_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3A_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3A_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3A_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3A_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3A_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3A_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B combined 52-issuer V5 candidate dataset',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3A_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3A_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3A_MARUTI_INPUT,
          P3A_ROHLTD_INPUT,
          P3A_SINCLAIR_INPUT,
          P3A_APOLLOHOSP_INPUT,
          P3A_CIPLA_INPUT,
          P3A_DRREDDY_INPUT,
          P3A_LALPATHLAB_INPUT,
          P3A_MAXHEALTH_INPUT,
          P3B_HCLTECH_INPUT,
          P3B_PERSISTENT_INPUT,
          P3B_TECHM_INPUT,
          P3B_CUMMINS_INPUT,
          P3B_SIEMENS_INPUT,
          P3B_TCI_INPUT,
          P3B_LICI_INPUT,
          P3B_ICICIGI_INPUT,
          P3B_CESC_INPUT,
          P3B_JSWENERGY_INPUT,
          P3B_TORNTPOWER_INPUT,
          P3B_NATIONALUM_INPUT,
          P3B_SAIL_INPUT,
          P3B_SHREECEM_INPUT,
          P3B_TATASTEEL_INPUT,
          P3B_ULTRACEMCO_INPUT,
          P3B_VEDL_INPUT,
          P3B_HDFCAMC_INPUT,
          P3B_ANGELONE_INPUT,
          P3B_MOTILALOFS_INPUT,
          P3B_NUVAMA_INPUT,
          P3B_AXISAMC_INPUT,
          P3B_BARODABNP_INPUT,
          P3B_KOTAKAMC_INPUT,
          P3B_SUNDARAMAMC_INPUT,
          P3B_TATAAMC_INPUT,
          P3B_BHARTIARTL_INPUT,
          P3B_IDEA_INPUT,
          P3B_TATACOMM_INPUT,
          P3B_ONGC_INPUT,
          P3B_OIL_INPUT,
          P3B_IOC_INPUT,
          P3B_HDFCBANK_INPUT,
          P3B_ICICIBANK_INPUT,
          P3B_SBIN_INPUT,
          P3B_AUBANK_INPUT,
        ]),
        datasetVersion: 'sha256:6e2e845246173355e769a07adc17422edb672e56ad64445276cd6b185133843e',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-26',
    record: 'docs/integration/IID-O3-P3B-COMBINED-52-SUPP-REFRESH-PA-DECISION-2026-12-26.md',
    recordSha256: '310abba2782bb96f97932d958a8a6519a5c071792043f4cb5d22943e5c59526f',
    operativeText: 'O3 — ADMITTED for local personal investment analysis.',
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3A_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3A_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3A_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3A_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3A_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3B_SUPP_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3A_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3A_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3A_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3B_SUPP_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_SUPP_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_SUPP_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_SUPP_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_SUPP_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SUPP_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_SUPP_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_SUPP_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_SUPP_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_SUPP_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_SUPP_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_SUPP_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_SUPP_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SUPP_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SUPP_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_SUPP_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_SUPP_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_SUPP_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_SUPP_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_SUPP_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_SUPP_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_SUPP_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_SUPP_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_SUPP_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUPP_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_SUPP_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_SUPP_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SUPP_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B-COMBINED-52-SUPP-REFRESH-2026-12-26 candidate (10 G1 / 3 G2, 35/38 usable)',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3A_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3A_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3A_MARUTI_INPUT,
          P3A_ROHLTD_INPUT,
          P3A_SINCLAIR_INPUT,
          P3B_SUPP_APOLLOHOSP_INPUT,
          P3A_CIPLA_INPUT,
          P3A_DRREDDY_INPUT,
          P3A_LALPATHLAB_INPUT,
          P3B_SUPP_MAXHEALTH_INPUT,
          P3B_SUPP_HCLTECH_INPUT,
          P3B_SUPP_PERSISTENT_INPUT,
          P3B_SUPP_TECHM_INPUT,
          P3B_SUPP_CUMMINS_INPUT,
          P3B_SUPP_SIEMENS_INPUT,
          P3B_SUPP_TCI_INPUT,
          P3B_SUPP_LICI_INPUT,
          P3B_SUPP_ICICIGI_INPUT,
          P3B_SUPP_CESC_INPUT,
          P3B_SUPP_JSWENERGY_INPUT,
          P3B_SUPP_TORNTPOWER_INPUT,
          P3B_SUPP_NATIONALUM_INPUT,
          P3B_SUPP_SAIL_INPUT,
          P3B_SUPP_SHREECEM_INPUT,
          P3B_SUPP_TATASTEEL_INPUT,
          P3B_SUPP_ULTRACEMCO_INPUT,
          P3B_SUPP_VEDL_INPUT,
          P3B_SUPP_HDFCAMC_INPUT,
          P3B_SUPP_ANGELONE_INPUT,
          P3B_SUPP_MOTILALOFS_INPUT,
          P3B_SUPP_NUVAMA_INPUT,
          P3B_AXISAMC_INPUT,
          P3B_SUPP_BARODABNP_INPUT,
          P3B_SUPP_KOTAKAMC_INPUT,
          P3B_SUPP_SUNDARAMAMC_INPUT,
          P3B_TATAAMC_INPUT,
          P3B_BHARTIARTL_INPUT,
          P3B_IDEA_INPUT,
          P3B_SUPP_TATACOMM_INPUT,
          P3B_ONGC_INPUT,
          P3B_SUPP_OIL_INPUT,
          P3B_IOC_INPUT,
          P3B_HDFCBANK_INPUT,
          P3B_ICICIBANK_INPUT,
          P3B_SUPP_SBIN_INPUT,
          P3B_AUBANK_INPUT,
        ]),
        datasetVersion: 'sha256:7d560595535872fd905ac76b40dad7a6d891462523a0d7d5d7d56a44ca8c66ad',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-26',
    record: 'docs/integration/IID-O3-P3B-COMBINED-52-SIEMENS-SA-REFRESH-PA-DECISION-2026-12-26.md',
    recordSha256: 'e884d25dabe8eb307ce8b3355c8684ae21e3f7ccfcc3e544da2d3443fa9bbded',
    operativeText: 'O3 — ADMITTED for local personal investment analysis.',
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3A_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3A_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3A_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3A_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3A_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3B_SUPP_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3A_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3A_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3A_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3B_SUPP_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_SUPP_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_SUPP_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_SUPP_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_SUPP_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SIEMENS_SA_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_SUPP_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_SUPP_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_SUPP_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_SUPP_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_SUPP_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_SUPP_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_SUPP_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SUPP_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SUPP_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_SUPP_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_SUPP_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_SUPP_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_SUPP_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_SUPP_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_SUPP_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_SUPP_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_SUPP_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_SUPP_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUPP_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_SUPP_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_SUPP_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SUPP_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B-COMBINED-52-SIEMENS-SA-REFRESH-2026-12-26 candidate (10 G1 / 3 G2, 35/38 usable, 15 warnings)',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3A_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3A_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3A_MARUTI_INPUT,
          P3A_ROHLTD_INPUT,
          P3A_SINCLAIR_INPUT,
          P3B_SUPP_APOLLOHOSP_INPUT,
          P3A_CIPLA_INPUT,
          P3A_DRREDDY_INPUT,
          P3A_LALPATHLAB_INPUT,
          P3B_SUPP_MAXHEALTH_INPUT,
          P3B_SUPP_HCLTECH_INPUT,
          P3B_SUPP_PERSISTENT_INPUT,
          P3B_SUPP_TECHM_INPUT,
          P3B_SUPP_CUMMINS_INPUT,
          P3B_SIEMENS_SA_SIEMENS_INPUT,
          P3B_SUPP_TCI_INPUT,
          P3B_SUPP_LICI_INPUT,
          P3B_SUPP_ICICIGI_INPUT,
          P3B_SUPP_CESC_INPUT,
          P3B_SUPP_JSWENERGY_INPUT,
          P3B_SUPP_TORNTPOWER_INPUT,
          P3B_SUPP_NATIONALUM_INPUT,
          P3B_SUPP_SAIL_INPUT,
          P3B_SUPP_SHREECEM_INPUT,
          P3B_SUPP_TATASTEEL_INPUT,
          P3B_SUPP_ULTRACEMCO_INPUT,
          P3B_SUPP_VEDL_INPUT,
          P3B_SUPP_HDFCAMC_INPUT,
          P3B_SUPP_ANGELONE_INPUT,
          P3B_SUPP_MOTILALOFS_INPUT,
          P3B_SUPP_NUVAMA_INPUT,
          P3B_AXISAMC_INPUT,
          P3B_SUPP_BARODABNP_INPUT,
          P3B_SUPP_KOTAKAMC_INPUT,
          P3B_SUPP_SUNDARAMAMC_INPUT,
          P3B_TATAAMC_INPUT,
          P3B_BHARTIARTL_INPUT,
          P3B_IDEA_INPUT,
          P3B_SUPP_TATACOMM_INPUT,
          P3B_ONGC_INPUT,
          P3B_SUPP_OIL_INPUT,
          P3B_IOC_INPUT,
          P3B_HDFCBANK_INPUT,
          P3B_ICICIBANK_INPUT,
          P3B_SUPP_SBIN_INPUT,
          P3B_AUBANK_INPUT,
        ]),
        datasetVersion: 'sha256:e44fac49d37e74144c389c5b87e68e4ede9007fe174bb9440178aa8a48a8c24c',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-26',
    record: 'docs/integration/IID-O3-P3B-COMBINED-52-AXISAMC-FY26-REFRESH-PA-DECISION-2026-12-26.md',
    recordSha256: '44d836c4c3e78a33711692b64d3bfcd87013df2f48b64b12e9b9935a5796ef35',
    operativeText: 'O3 — ADMITTED for local personal investment analysis.',
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3A_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3A_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3A_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3A_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3A_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3B_SUPP_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3A_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3A_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3A_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3B_SUPP_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_SUPP_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_SUPP_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_SUPP_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_SUPP_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SIEMENS_SA_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_SUPP_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_SUPP_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_SUPP_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_SUPP_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_SUPP_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_SUPP_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_SUPP_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SUPP_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SUPP_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_SUPP_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_SUPP_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_SUPP_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_SUPP_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_SUPP_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_SUPP_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_SUPP_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_FY26_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_SUPP_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_SUPP_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUPP_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_SUPP_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_SUPP_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SUPP_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B-COMBINED-52-AXISAMC-FY26-REFRESH-2026-12-26 candidate (10 G1 / 3 G2, 35/38 usable, 14 warnings, 0 period warnings)',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3A_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3A_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3A_MARUTI_INPUT,
          P3A_ROHLTD_INPUT,
          P3A_SINCLAIR_INPUT,
          P3B_SUPP_APOLLOHOSP_INPUT,
          P3A_CIPLA_INPUT,
          P3A_DRREDDY_INPUT,
          P3A_LALPATHLAB_INPUT,
          P3B_SUPP_MAXHEALTH_INPUT,
          P3B_SUPP_HCLTECH_INPUT,
          P3B_SUPP_PERSISTENT_INPUT,
          P3B_SUPP_TECHM_INPUT,
          P3B_SUPP_CUMMINS_INPUT,
          P3B_SIEMENS_SA_SIEMENS_INPUT,
          P3B_SUPP_TCI_INPUT,
          P3B_SUPP_LICI_INPUT,
          P3B_SUPP_ICICIGI_INPUT,
          P3B_SUPP_CESC_INPUT,
          P3B_SUPP_JSWENERGY_INPUT,
          P3B_SUPP_TORNTPOWER_INPUT,
          P3B_SUPP_NATIONALUM_INPUT,
          P3B_SUPP_SAIL_INPUT,
          P3B_SUPP_SHREECEM_INPUT,
          P3B_SUPP_TATASTEEL_INPUT,
          P3B_SUPP_ULTRACEMCO_INPUT,
          P3B_SUPP_VEDL_INPUT,
          P3B_SUPP_HDFCAMC_INPUT,
          P3B_SUPP_ANGELONE_INPUT,
          P3B_SUPP_MOTILALOFS_INPUT,
          P3B_SUPP_NUVAMA_INPUT,
          P3B_AXISAMC_FY26_AXISAMC_INPUT,
          P3B_SUPP_BARODABNP_INPUT,
          P3B_SUPP_KOTAKAMC_INPUT,
          P3B_SUPP_SUNDARAMAMC_INPUT,
          P3B_TATAAMC_INPUT,
          P3B_BHARTIARTL_INPUT,
          P3B_IDEA_INPUT,
          P3B_SUPP_TATACOMM_INPUT,
          P3B_ONGC_INPUT,
          P3B_SUPP_OIL_INPUT,
          P3B_IOC_INPUT,
          P3B_HDFCBANK_INPUT,
          P3B_ICICIBANK_INPUT,
          P3B_SUPP_SBIN_INPUT,
          P3B_AUBANK_INPUT,
        ]),
        datasetVersion: 'sha256:d205cd8157513900e7d1577cbdf47ceaf855e640c0c9ad681069e732c562509e',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-26',
    record: 'docs/integration/IID-O3-P3B-COMBINED-53-RATEGAIN-REFRESH-PA-DECISION-2026-12-26.md',
    recordSha256: 'e1a05fea9797bb52f0975c7f0bd9cce6ede4050feba72edceaccfebd625bd82b',
    operativeText: 'O3 — ADMITTED for local personal investment analysis.',
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3A_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3A_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3A_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3A_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3A_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3B_SUPP_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3A_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3A_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3A_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3B_SUPP_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_SUPP_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_SUPP_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_SUPP_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_SUPP_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SIEMENS_SA_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_SUPP_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_SUPP_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_SUPP_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_SUPP_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_SUPP_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_SUPP_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_SUPP_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SUPP_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SUPP_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_SUPP_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_SUPP_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_SUPP_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_SUPP_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_SUPP_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_SUPP_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_SUPP_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_FY26_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_SUPP_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_SUPP_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUPP_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_SUPP_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_SUPP_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SUPP_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rategain', inputDigest: P3B_RATEGAIN_RATEGAIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B-COMBINED-53-RATEGAIN-REFRESH-2026-12-26 candidate (11 G1 / 2 G2, 36/38 usable, 14 warnings, 0 period warnings)',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3A_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3A_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3A_MARUTI_INPUT,
          P3A_ROHLTD_INPUT,
          P3A_SINCLAIR_INPUT,
          P3B_SUPP_APOLLOHOSP_INPUT,
          P3A_CIPLA_INPUT,
          P3A_DRREDDY_INPUT,
          P3A_LALPATHLAB_INPUT,
          P3B_SUPP_MAXHEALTH_INPUT,
          P3B_SUPP_HCLTECH_INPUT,
          P3B_SUPP_PERSISTENT_INPUT,
          P3B_SUPP_TECHM_INPUT,
          P3B_SUPP_CUMMINS_INPUT,
          P3B_SIEMENS_SA_SIEMENS_INPUT,
          P3B_SUPP_TCI_INPUT,
          P3B_SUPP_LICI_INPUT,
          P3B_SUPP_ICICIGI_INPUT,
          P3B_SUPP_CESC_INPUT,
          P3B_SUPP_JSWENERGY_INPUT,
          P3B_SUPP_TORNTPOWER_INPUT,
          P3B_SUPP_NATIONALUM_INPUT,
          P3B_SUPP_SAIL_INPUT,
          P3B_SUPP_SHREECEM_INPUT,
          P3B_SUPP_TATASTEEL_INPUT,
          P3B_SUPP_ULTRACEMCO_INPUT,
          P3B_SUPP_VEDL_INPUT,
          P3B_SUPP_HDFCAMC_INPUT,
          P3B_SUPP_ANGELONE_INPUT,
          P3B_SUPP_MOTILALOFS_INPUT,
          P3B_SUPP_NUVAMA_INPUT,
          P3B_AXISAMC_FY26_AXISAMC_INPUT,
          P3B_SUPP_BARODABNP_INPUT,
          P3B_SUPP_KOTAKAMC_INPUT,
          P3B_SUPP_SUNDARAMAMC_INPUT,
          P3B_TATAAMC_INPUT,
          P3B_BHARTIARTL_INPUT,
          P3B_IDEA_INPUT,
          P3B_SUPP_TATACOMM_INPUT,
          P3B_ONGC_INPUT,
          P3B_SUPP_OIL_INPUT,
          P3B_IOC_INPUT,
          P3B_HDFCBANK_INPUT,
          P3B_ICICIBANK_INPUT,
          P3B_SUPP_SBIN_INPUT,
          P3B_AUBANK_INPUT,
          P3B_RATEGAIN_RATEGAIN_INPUT,
        ]),
        datasetVersion: 'sha256:37ee1335895b8647dbe4160eb8e8132aeb2efd3e4313f2b5c178a5b8fb70980d',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-26',
    record: 'docs/integration/IID-O3-P3B-COMBINED-53-UTL-GERC-REFRESH-PA-DECISION-2026-12-26.md',
    recordSha256: 'f96182adf0a90908c73ea13377f520d6a424a40f886b66552b485a8d930a5526',
    operativeText: 'O3 — ADMITTED for local personal investment analysis.',
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3A_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3A_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3A_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3A_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3A_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3B_SUPP_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3A_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3A_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3A_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3B_SUPP_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_SUPP_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_SUPP_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_SUPP_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_SUPP_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SIEMENS_SA_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_SUPP_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_SUPP_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_SUPP_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_SUPP_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_SUPP_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_UTL_GERC_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_SUPP_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SUPP_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SUPP_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_SUPP_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_SUPP_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_SUPP_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_SUPP_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_SUPP_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_SUPP_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_SUPP_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_FY26_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_SUPP_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_SUPP_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUPP_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_SUPP_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_SUPP_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SUPP_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rategain', inputDigest: P3B_RATEGAIN_RATEGAIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B-COMBINED-53-UTL-GERC-REFRESH-2026-12-26 candidate (12 G1 / 1 G2, 37/38 usable, 14 warnings, 0 period warnings)',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3A_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3A_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3A_MARUTI_INPUT,
          P3A_ROHLTD_INPUT,
          P3A_SINCLAIR_INPUT,
          P3B_SUPP_APOLLOHOSP_INPUT,
          P3A_CIPLA_INPUT,
          P3A_DRREDDY_INPUT,
          P3A_LALPATHLAB_INPUT,
          P3B_SUPP_MAXHEALTH_INPUT,
          P3B_SUPP_HCLTECH_INPUT,
          P3B_SUPP_PERSISTENT_INPUT,
          P3B_SUPP_TECHM_INPUT,
          P3B_SUPP_CUMMINS_INPUT,
          P3B_SIEMENS_SA_SIEMENS_INPUT,
          P3B_SUPP_TCI_INPUT,
          P3B_SUPP_LICI_INPUT,
          P3B_SUPP_ICICIGI_INPUT,
          P3B_SUPP_CESC_INPUT,
          P3B_SUPP_JSWENERGY_INPUT,
          P3B_UTL_GERC_TORNTPOWER_INPUT,
          P3B_SUPP_NATIONALUM_INPUT,
          P3B_SUPP_SAIL_INPUT,
          P3B_SUPP_SHREECEM_INPUT,
          P3B_SUPP_TATASTEEL_INPUT,
          P3B_SUPP_ULTRACEMCO_INPUT,
          P3B_SUPP_VEDL_INPUT,
          P3B_SUPP_HDFCAMC_INPUT,
          P3B_SUPP_ANGELONE_INPUT,
          P3B_SUPP_MOTILALOFS_INPUT,
          P3B_SUPP_NUVAMA_INPUT,
          P3B_AXISAMC_FY26_AXISAMC_INPUT,
          P3B_SUPP_BARODABNP_INPUT,
          P3B_SUPP_KOTAKAMC_INPUT,
          P3B_SUPP_SUNDARAMAMC_INPUT,
          P3B_TATAAMC_INPUT,
          P3B_BHARTIARTL_INPUT,
          P3B_IDEA_INPUT,
          P3B_SUPP_TATACOMM_INPUT,
          P3B_ONGC_INPUT,
          P3B_SUPP_OIL_INPUT,
          P3B_IOC_INPUT,
          P3B_HDFCBANK_INPUT,
          P3B_ICICIBANK_INPUT,
          P3B_SUPP_SBIN_INPUT,
          P3B_AUBANK_INPUT,
          P3B_RATEGAIN_RATEGAIN_INPUT,
        ]),
        datasetVersion: 'sha256:453eb3bf1f784eb2d860f7951f0d86a402107277e4c291f38d9c468ab1f13252',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-26',
    record: 'docs/integration/IID-O3-P3B-COMBINED-53-ALL-G1-PA-DECISION-2026-12-26.md',
    recordSha256: '28c810e02ac7b0d220ae079365dafeed1860c3b06dffb58b2ae7566ea50ac4a4',
    operativeText: 'O3 — ADMITTED for local personal investment analysis.',
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3A_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3A_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3A_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3A_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3A_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3B_SUPP_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3A_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3A_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3A_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3B_SUPP_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_SUPP_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_SUPP_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_SUPP_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_SUPP_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SIEMENS_SA_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_SUPP_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_SUPP_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_SUPP_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_SUPP_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_SUPP_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_UTL_GERC_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_SUPP_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SUPP_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SUPP_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_SUPP_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_SUPP_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_ALL_G1_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_SUPP_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_SUPP_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_SUPP_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_SUPP_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_FY26_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_SUPP_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_SUPP_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUPP_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_SUPP_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_SUPP_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SUPP_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rategain', inputDigest: P3B_RATEGAIN_RATEGAIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B-COMBINED-53-ALL-G1-2026-12-26 candidate (13/13 G1, 38/38 usable, 14 warnings, 0 period warnings)',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3A_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3A_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3A_MARUTI_INPUT,
          P3A_ROHLTD_INPUT,
          P3A_SINCLAIR_INPUT,
          P3B_SUPP_APOLLOHOSP_INPUT,
          P3A_CIPLA_INPUT,
          P3A_DRREDDY_INPUT,
          P3A_LALPATHLAB_INPUT,
          P3B_SUPP_MAXHEALTH_INPUT,
          P3B_SUPP_HCLTECH_INPUT,
          P3B_SUPP_PERSISTENT_INPUT,
          P3B_SUPP_TECHM_INPUT,
          P3B_SUPP_CUMMINS_INPUT,
          P3B_SIEMENS_SA_SIEMENS_INPUT,
          P3B_SUPP_TCI_INPUT,
          P3B_SUPP_LICI_INPUT,
          P3B_SUPP_ICICIGI_INPUT,
          P3B_SUPP_CESC_INPUT,
          P3B_SUPP_JSWENERGY_INPUT,
          P3B_UTL_GERC_TORNTPOWER_INPUT,
          P3B_SUPP_NATIONALUM_INPUT,
          P3B_SUPP_SAIL_INPUT,
          P3B_SUPP_SHREECEM_INPUT,
          P3B_SUPP_TATASTEEL_INPUT,
          P3B_SUPP_ULTRACEMCO_INPUT,
          P3B_ALL_G1_VEDL_INPUT,
          P3B_SUPP_HDFCAMC_INPUT,
          P3B_SUPP_ANGELONE_INPUT,
          P3B_SUPP_MOTILALOFS_INPUT,
          P3B_SUPP_NUVAMA_INPUT,
          P3B_AXISAMC_FY26_AXISAMC_INPUT,
          P3B_SUPP_BARODABNP_INPUT,
          P3B_SUPP_KOTAKAMC_INPUT,
          P3B_SUPP_SUNDARAMAMC_INPUT,
          P3B_TATAAMC_INPUT,
          P3B_BHARTIARTL_INPUT,
          P3B_IDEA_INPUT,
          P3B_SUPP_TATACOMM_INPUT,
          P3B_ONGC_INPUT,
          P3B_SUPP_OIL_INPUT,
          P3B_IOC_INPUT,
          P3B_HDFCBANK_INPUT,
          P3B_ICICIBANK_INPUT,
          P3B_SUPP_SBIN_INPUT,
          P3B_AUBANK_INPUT,
          P3B_RATEGAIN_RATEGAIN_INPUT,
        ]),
        datasetVersion: 'sha256:3b3dda5d9176bb84af204c44e45366d61a78fad5627cc54ccb27ceac0eaef343',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-26',
    record: 'docs/integration/IID-O3-P3B-COMBINED-53-SIGNED-CLEAN-PA-DECISION-2026-12-26.md',
    recordSha256: '3b6d7d4ada5e0ca143984ff188deb021a02cf2eda8f41d47bb63be8e30b501aa',
    operativeText: 'O3 — ADMITTED for local personal investment analysis.',
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3A_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3A_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3A_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3A_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3A_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3B_SUPP_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3A_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3A_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3A_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3B_SUPP_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_SUPP_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_SUPP_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_SUPP_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_SUPP_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SIEMENS_SA_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_SUPP_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_SUPP_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_SUPP_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_SUPP_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_SUPP_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_UTL_GERC_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_SUPP_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SUPP_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SUPP_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_SUPP_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_SUPP_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_ALL_G1_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_SUPP_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_SUPP_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_SUPP_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_SUPP_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_FY26_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_SUPP_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_SUPP_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUPP_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_SUPP_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_SUPP_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SUPP_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rategain', inputDigest: P3B_RATEGAIN_RATEGAIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B-COMBINED-53-SIGNED-CLEAN-2026-12-26 candidate (13/13 G1, 38/38 usable, 0 errors, 0 warnings)',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3A_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3A_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3A_MARUTI_INPUT,
          P3A_ROHLTD_INPUT,
          P3A_SINCLAIR_INPUT,
          P3B_SUPP_APOLLOHOSP_INPUT,
          P3A_CIPLA_INPUT,
          P3A_DRREDDY_INPUT,
          P3A_LALPATHLAB_INPUT,
          P3B_SUPP_MAXHEALTH_INPUT,
          P3B_SUPP_HCLTECH_INPUT,
          P3B_SUPP_PERSISTENT_INPUT,
          P3B_SUPP_TECHM_INPUT,
          P3B_SUPP_CUMMINS_INPUT,
          P3B_SIEMENS_SA_SIEMENS_INPUT,
          P3B_SUPP_TCI_INPUT,
          P3B_SUPP_LICI_INPUT,
          P3B_SUPP_ICICIGI_INPUT,
          P3B_SUPP_CESC_INPUT,
          P3B_SUPP_JSWENERGY_INPUT,
          P3B_UTL_GERC_TORNTPOWER_INPUT,
          P3B_SUPP_NATIONALUM_INPUT,
          P3B_SUPP_SAIL_INPUT,
          P3B_SUPP_SHREECEM_INPUT,
          P3B_SUPP_TATASTEEL_INPUT,
          P3B_SUPP_ULTRACEMCO_INPUT,
          P3B_ALL_G1_VEDL_INPUT,
          P3B_SUPP_HDFCAMC_INPUT,
          P3B_SUPP_ANGELONE_INPUT,
          P3B_SUPP_MOTILALOFS_INPUT,
          P3B_SUPP_NUVAMA_INPUT,
          P3B_AXISAMC_FY26_AXISAMC_INPUT,
          P3B_SUPP_BARODABNP_INPUT,
          P3B_SUPP_KOTAKAMC_INPUT,
          P3B_SUPP_SUNDARAMAMC_INPUT,
          P3B_TATAAMC_INPUT,
          P3B_BHARTIARTL_INPUT,
          P3B_IDEA_INPUT,
          P3B_SUPP_TATACOMM_INPUT,
          P3B_ONGC_INPUT,
          P3B_SUPP_OIL_INPUT,
          P3B_IOC_INPUT,
          P3B_HDFCBANK_INPUT,
          P3B_ICICIBANK_INPUT,
          P3B_SUPP_SBIN_INPUT,
          P3B_AUBANK_INPUT,
          P3B_RATEGAIN_RATEGAIN_INPUT,
        ]),
        datasetVersion: 'sha256:6bd16b83f8a69f768e444e8c45f3bb1ae509af3b6fe4a8e7ba8c6ffdacb36cf0',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-26',
    record: 'docs/integration/IID-O3-P3B-COMBINED-53-HISTORY-BACKFILL-PA-DECISION-2026-12-26.md',
    recordSha256: 'f4f30353cce32034449cf508cd68101d78191c1a4513198198ebe1ab9be4de00',
    operativeText: 'Personal-use operator declaration admitting the 10 backfilled annual-history bundles under `evidence/real-issuer/P3B-COMBINED-53-HISTORY-BACKFILL-2026-12-26/ingest-input/` together with the 43 unchanged bundles previously admitted under `P3B-COMBINED-53-SIGNED-CLEAN-2026-12-26`',
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3B_BF_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3B_BF_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3B_BF_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3B_BF_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3B_BF_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3B_SUPP_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3B_BF_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3B_BF_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3B_BF_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3B_SUPP_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_SUPP_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_SUPP_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_SUPP_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_SUPP_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SIEMENS_SA_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_SUPP_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_SUPP_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_SUPP_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_SUPP_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_SUPP_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_UTL_GERC_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_SUPP_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SUPP_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SUPP_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_SUPP_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_SUPP_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_BF_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_SUPP_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_SUPP_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_SUPP_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_SUPP_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_FY26_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_SUPP_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_SUPP_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUPP_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_BF_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_SUPP_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_SUPP_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SUPP_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rategain', inputDigest: P3B_RATEGAIN_RATEGAIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B-COMBINED-53-SIGNED-CLEAN-2026-12-26 candidate (13/13 G1, 38/38 usable, 0 errors, 0 warnings)',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3B_BF_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3B_BF_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3B_BF_MARUTI_INPUT,
          P3B_BF_ROHLTD_INPUT,
          P3B_BF_SINCLAIR_INPUT,
          P3B_SUPP_APOLLOHOSP_INPUT,
          P3B_BF_CIPLA_INPUT,
          P3B_BF_DRREDDY_INPUT,
          P3B_BF_LALPATHLAB_INPUT,
          P3B_SUPP_MAXHEALTH_INPUT,
          P3B_SUPP_HCLTECH_INPUT,
          P3B_SUPP_PERSISTENT_INPUT,
          P3B_SUPP_TECHM_INPUT,
          P3B_SUPP_CUMMINS_INPUT,
          P3B_SIEMENS_SA_SIEMENS_INPUT,
          P3B_SUPP_TCI_INPUT,
          P3B_SUPP_LICI_INPUT,
          P3B_SUPP_ICICIGI_INPUT,
          P3B_SUPP_CESC_INPUT,
          P3B_SUPP_JSWENERGY_INPUT,
          P3B_UTL_GERC_TORNTPOWER_INPUT,
          P3B_SUPP_NATIONALUM_INPUT,
          P3B_SUPP_SAIL_INPUT,
          P3B_SUPP_SHREECEM_INPUT,
          P3B_SUPP_TATASTEEL_INPUT,
          P3B_SUPP_ULTRACEMCO_INPUT,
          P3B_BF_VEDL_INPUT,
          P3B_SUPP_HDFCAMC_INPUT,
          P3B_SUPP_ANGELONE_INPUT,
          P3B_SUPP_MOTILALOFS_INPUT,
          P3B_SUPP_NUVAMA_INPUT,
          P3B_AXISAMC_FY26_AXISAMC_INPUT,
          P3B_SUPP_BARODABNP_INPUT,
          P3B_SUPP_KOTAKAMC_INPUT,
          P3B_SUPP_SUNDARAMAMC_INPUT,
          P3B_BF_TATAAMC_INPUT,
          P3B_BHARTIARTL_INPUT,
          P3B_IDEA_INPUT,
          P3B_SUPP_TATACOMM_INPUT,
          P3B_ONGC_INPUT,
          P3B_SUPP_OIL_INPUT,
          P3B_IOC_INPUT,
          P3B_HDFCBANK_INPUT,
          P3B_ICICIBANK_INPUT,
          P3B_SUPP_SBIN_INPUT,
          P3B_AUBANK_INPUT,
          P3B_RATEGAIN_RATEGAIN_INPUT,
        ]),
        datasetVersion: 'sha256:25b96b40f8640dc11243fe15962422ed08dc17cd12cc2071dd1eedbf18abb6db',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-27',
    record: 'docs/integration/IID-O3-P3B-COMBINED-53-COMPLETE-HISTORY-PA-DECISION-2026-12-27.md',
    recordSha256: 'b1a75055fbacacae89ef784f9b5822f7398eea65c43604da80a5f3f80c70cb2e',
    operativeText: 'Personal-use operator declaration admitting the FY24-FY26 `tataamc` bundle under `evidence/real-issuer/P3B-COMBINED-53-COMPLETE-HISTORY-2026-12-27/ingest-input/tataamc` together with the 52 unchanged bundles previously admitted under `P3B-COMBINED-53-HISTORY-BACKFILL-2026-12-26`',
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3B_BF_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3B_BF_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3B_BF_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3B_BF_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3B_BF_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3B_SUPP_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3B_BF_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3B_BF_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3B_BF_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3B_SUPP_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_SUPP_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_SUPP_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_SUPP_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_SUPP_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SIEMENS_SA_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_SUPP_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_SUPP_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_SUPP_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_SUPP_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_SUPP_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_UTL_GERC_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_SUPP_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SUPP_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SUPP_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_SUPP_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_SUPP_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_BF_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_SUPP_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_SUPP_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_SUPP_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_SUPP_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_FY26_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_SUPP_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_SUPP_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUPP_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_COMPLETE_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_SUPP_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_SUPP_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SUPP_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rategain', inputDigest: P3B_RATEGAIN_RATEGAIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B-COMBINED-53-COMPLETE-HISTORY-2026-12-27 candidate (53/53 >=3 annual, 13/13 G1, 0 errors, 0 warnings)',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3B_BF_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3B_BF_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3B_BF_MARUTI_INPUT,
          P3B_BF_ROHLTD_INPUT,
          P3B_BF_SINCLAIR_INPUT,
          P3B_SUPP_APOLLOHOSP_INPUT,
          P3B_BF_CIPLA_INPUT,
          P3B_BF_DRREDDY_INPUT,
          P3B_BF_LALPATHLAB_INPUT,
          P3B_SUPP_MAXHEALTH_INPUT,
          P3B_SUPP_HCLTECH_INPUT,
          P3B_SUPP_PERSISTENT_INPUT,
          P3B_SUPP_TECHM_INPUT,
          P3B_SUPP_CUMMINS_INPUT,
          P3B_SIEMENS_SA_SIEMENS_INPUT,
          P3B_SUPP_TCI_INPUT,
          P3B_SUPP_LICI_INPUT,
          P3B_SUPP_ICICIGI_INPUT,
          P3B_SUPP_CESC_INPUT,
          P3B_SUPP_JSWENERGY_INPUT,
          P3B_UTL_GERC_TORNTPOWER_INPUT,
          P3B_SUPP_NATIONALUM_INPUT,
          P3B_SUPP_SAIL_INPUT,
          P3B_SUPP_SHREECEM_INPUT,
          P3B_SUPP_TATASTEEL_INPUT,
          P3B_SUPP_ULTRACEMCO_INPUT,
          P3B_BF_VEDL_INPUT,
          P3B_SUPP_HDFCAMC_INPUT,
          P3B_SUPP_ANGELONE_INPUT,
          P3B_SUPP_MOTILALOFS_INPUT,
          P3B_SUPP_NUVAMA_INPUT,
          P3B_AXISAMC_FY26_AXISAMC_INPUT,
          P3B_SUPP_BARODABNP_INPUT,
          P3B_SUPP_KOTAKAMC_INPUT,
          P3B_SUPP_SUNDARAMAMC_INPUT,
          P3B_COMPLETE_TATAAMC_INPUT,
          P3B_BHARTIARTL_INPUT,
          P3B_IDEA_INPUT,
          P3B_SUPP_TATACOMM_INPUT,
          P3B_ONGC_INPUT,
          P3B_SUPP_OIL_INPUT,
          P3B_IOC_INPUT,
          P3B_HDFCBANK_INPUT,
          P3B_ICICIBANK_INPUT,
          P3B_SUPP_SBIN_INPUT,
          P3B_AUBANK_INPUT,
          P3B_RATEGAIN_RATEGAIN_INPUT,
        ]),
        datasetVersion: 'sha256:08dc5fb8cf4be5dfb34a2a60ed60220596379775c96b71c2fbe45ec1871f53b9',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-27',
    record: 'docs/integration/IID-O3-P3B-COMBINED-53-NET-DEBT-FIX-PA-DECISION-2026-12-27.md',
    recordSha256: '7cd357cad2c668891ab09507cc8da17b1817f9216b641623327068e02839a196',
    operativeText:
      'Personal-use operator declaration admitting the net-debt-reconciled `bhartiartl`, `idea`, and `ongc` bundles under `evidence/real-issuer/P3B-COMBINED-53-NET-DEBT-FIX-2026-12-27/ingest-input` together with the 50 unchanged bundles previously admitted under `P3B-COMBINED-53-COMPLETE-HISTORY-2026-12-27`',
    instrument: 'OPERATOR_DECLARATION' as const,
    independentSourceRightsVerification: 'NONE_PERFORMED' as const,
    redistribution: 'NOT_AUTHORISED' as const,
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3B_BF_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3B_BF_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3B_BF_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3B_BF_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3B_BF_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3B_SUPP_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3B_BF_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3B_BF_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3B_BF_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3B_SUPP_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_SUPP_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_SUPP_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_SUPP_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_SUPP_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SIEMENS_SA_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_SUPP_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_SUPP_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_SUPP_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_SUPP_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_SUPP_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_UTL_GERC_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_SUPP_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SUPP_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SUPP_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_SUPP_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_SUPP_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_BF_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_SUPP_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_SUPP_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_SUPP_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_SUPP_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_FY26_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_SUPP_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_SUPP_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUPP_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_COMPLETE_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_ND_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_ND_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_SUPP_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ND_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_SUPP_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SUPP_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rategain', inputDigest: P3B_RATEGAIN_RATEGAIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B-COMBINED-53-NET-DEBT-FIX-2026-12-27 candidate (57/159 live valuations, 13/13 G1, 0 errors, 0 warnings)',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3B_BF_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3B_BF_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3B_BF_MARUTI_INPUT,
          P3B_BF_ROHLTD_INPUT,
          P3B_BF_SINCLAIR_INPUT,
          P3B_SUPP_APOLLOHOSP_INPUT,
          P3B_BF_CIPLA_INPUT,
          P3B_BF_DRREDDY_INPUT,
          P3B_BF_LALPATHLAB_INPUT,
          P3B_SUPP_MAXHEALTH_INPUT,
          P3B_SUPP_HCLTECH_INPUT,
          P3B_SUPP_PERSISTENT_INPUT,
          P3B_SUPP_TECHM_INPUT,
          P3B_SUPP_CUMMINS_INPUT,
          P3B_SIEMENS_SA_SIEMENS_INPUT,
          P3B_SUPP_TCI_INPUT,
          P3B_SUPP_LICI_INPUT,
          P3B_SUPP_ICICIGI_INPUT,
          P3B_SUPP_CESC_INPUT,
          P3B_SUPP_JSWENERGY_INPUT,
          P3B_UTL_GERC_TORNTPOWER_INPUT,
          P3B_SUPP_NATIONALUM_INPUT,
          P3B_SUPP_SAIL_INPUT,
          P3B_SUPP_SHREECEM_INPUT,
          P3B_SUPP_TATASTEEL_INPUT,
          P3B_SUPP_ULTRACEMCO_INPUT,
          P3B_BF_VEDL_INPUT,
          P3B_SUPP_HDFCAMC_INPUT,
          P3B_SUPP_ANGELONE_INPUT,
          P3B_SUPP_MOTILALOFS_INPUT,
          P3B_SUPP_NUVAMA_INPUT,
          P3B_AXISAMC_FY26_AXISAMC_INPUT,
          P3B_SUPP_BARODABNP_INPUT,
          P3B_SUPP_KOTAKAMC_INPUT,
          P3B_SUPP_SUNDARAMAMC_INPUT,
          P3B_COMPLETE_TATAAMC_INPUT,
          P3B_ND_BHARTIARTL_INPUT,
          P3B_ND_IDEA_INPUT,
          P3B_SUPP_TATACOMM_INPUT,
          P3B_ND_ONGC_INPUT,
          P3B_SUPP_OIL_INPUT,
          P3B_IOC_INPUT,
          P3B_HDFCBANK_INPUT,
          P3B_ICICIBANK_INPUT,
          P3B_SUPP_SBIN_INPUT,
          P3B_AUBANK_INPUT,
          P3B_RATEGAIN_RATEGAIN_INPUT,
        ]),
        datasetVersion: 'sha256:5b2c4fc9daf5a57a14a7128ba1b4da664a07cf31789b5f4aeda598df3670d17c',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-27',
    record: 'docs/integration/IID-O3-P3B-COMBINED-55-INS-LIFE-PA-DECISION-2026-12-27.md',
    recordSha256: '6098a31be94552758bc5570c8fbab782103caa698c15dbc2ad6066e0bb2f3206',
    operativeText:
      'Personal-use operator declaration admitting the newly extracted `hdfclife` and `sbilife` bundles under `evidence/real-issuer/P3B-COMBINED-55-INS-LIFE-2026-12-27/ingest-input` together with the 53 unchanged bundles previously admitted under `P3B-COMBINED-53-NET-DEBT-FIX-2026-12-27`',
    instrument: 'OPERATOR_DECLARATION' as const,
    independentSourceRightsVerification: 'NONE_PERFORMED' as const,
    redistribution: 'NOT_AUTHORISED' as const,
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3B_BF_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3B_BF_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3B_BF_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3B_BF_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3B_BF_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3B_SUPP_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3B_BF_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3B_BF_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3B_BF_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3B_SUPP_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_SUPP_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_SUPP_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_SUPP_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_SUPP_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SIEMENS_SA_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_SUPP_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_SUPP_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_SUPP_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_SUPP_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_SUPP_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_UTL_GERC_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_SUPP_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SUPP_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SUPP_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_SUPP_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_SUPP_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_BF_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_SUPP_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_SUPP_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_SUPP_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_SUPP_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_FY26_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_SUPP_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_SUPP_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUPP_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_COMPLETE_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_ND_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_ND_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_SUPP_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ND_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_SUPP_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SUPP_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rategain', inputDigest: P3B_RATEGAIN_RATEGAIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfclife', inputDigest: P3B_55_HDFCLIFE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbilife', inputDigest: P3B_55_SBILIFE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B-COMBINED-55-INS-LIFE-2026-12-27 candidate (73/148 live valuations, P_EMBEDDED_VALUE 3/3 life insurers, 13/13 G1, 0 errors, 0 warnings)',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3B_BF_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3B_BF_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3B_BF_MARUTI_INPUT,
          P3B_BF_ROHLTD_INPUT,
          P3B_BF_SINCLAIR_INPUT,
          P3B_SUPP_APOLLOHOSP_INPUT,
          P3B_BF_CIPLA_INPUT,
          P3B_BF_DRREDDY_INPUT,
          P3B_BF_LALPATHLAB_INPUT,
          P3B_SUPP_MAXHEALTH_INPUT,
          P3B_SUPP_HCLTECH_INPUT,
          P3B_SUPP_PERSISTENT_INPUT,
          P3B_SUPP_TECHM_INPUT,
          P3B_SUPP_CUMMINS_INPUT,
          P3B_SIEMENS_SA_SIEMENS_INPUT,
          P3B_SUPP_TCI_INPUT,
          P3B_SUPP_LICI_INPUT,
          P3B_SUPP_ICICIGI_INPUT,
          P3B_SUPP_CESC_INPUT,
          P3B_SUPP_JSWENERGY_INPUT,
          P3B_UTL_GERC_TORNTPOWER_INPUT,
          P3B_SUPP_NATIONALUM_INPUT,
          P3B_SUPP_SAIL_INPUT,
          P3B_SUPP_SHREECEM_INPUT,
          P3B_SUPP_TATASTEEL_INPUT,
          P3B_SUPP_ULTRACEMCO_INPUT,
          P3B_BF_VEDL_INPUT,
          P3B_SUPP_HDFCAMC_INPUT,
          P3B_SUPP_ANGELONE_INPUT,
          P3B_SUPP_MOTILALOFS_INPUT,
          P3B_SUPP_NUVAMA_INPUT,
          P3B_AXISAMC_FY26_AXISAMC_INPUT,
          P3B_SUPP_BARODABNP_INPUT,
          P3B_SUPP_KOTAKAMC_INPUT,
          P3B_SUPP_SUNDARAMAMC_INPUT,
          P3B_COMPLETE_TATAAMC_INPUT,
          P3B_ND_BHARTIARTL_INPUT,
          P3B_ND_IDEA_INPUT,
          P3B_SUPP_TATACOMM_INPUT,
          P3B_ND_ONGC_INPUT,
          P3B_SUPP_OIL_INPUT,
          P3B_IOC_INPUT,
          P3B_HDFCBANK_INPUT,
          P3B_ICICIBANK_INPUT,
          P3B_SUPP_SBIN_INPUT,
          P3B_AUBANK_INPUT,
          P3B_RATEGAIN_RATEGAIN_INPUT,
          P3B_55_HDFCLIFE_INPUT,
          P3B_55_SBILIFE_INPUT,
        ]),
        datasetVersion: 'sha256:4604a5f0c884b181b2850d4fc9ca0cf7eecbcdf2eb9610a0e03d2051822897cb',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-27',
    record: 'docs/integration/IID-O3-P3B-COMBINED-55-CA-VEDL-PA-DECISION-2026-12-27.md',
    recordSha256: '0ef10184b75933a5d01116af149d919a1dc6b255649af0d3745695d962033305',
    operativeText:
      'Personal-use operator declaration admitting the corporate-action-normalized `lici`, `drreddy`, `lalpathlab`, and `hdfcamc` bundles and the FY24-debt-reconciled `vedl` bundle under `evidence/real-issuer/P3B-COMBINED-55-CA-VEDL-2026-12-27/ingest-input` together with the 50 unchanged bundles previously admitted under `P3B-COMBINED-55-INS-LIFE-2026-12-27`',
    instrument: 'OPERATOR_DECLARATION' as const,
    independentSourceRightsVerification: 'NONE_PERFORMED' as const,
    redistribution: 'NOT_AUTHORISED' as const,
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3B_BF_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3B_BF_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3B_BF_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3B_BF_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3B_BF_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3B_SUPP_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3B_BF_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3B_CA_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3B_CA_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3B_SUPP_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_SUPP_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_SUPP_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_SUPP_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_SUPP_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_SIEMENS_SA_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_SUPP_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_CA_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_SUPP_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_SUPP_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_SUPP_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_UTL_GERC_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_SUPP_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SUPP_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SUPP_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_SUPP_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_SUPP_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_CA_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_CA_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_SUPP_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_SUPP_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_SUPP_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_FY26_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_SUPP_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_SUPP_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUPP_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_COMPLETE_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_ND_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_ND_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_SUPP_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ND_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_SUPP_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SUPP_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rategain', inputDigest: P3B_RATEGAIN_RATEGAIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfclife', inputDigest: P3B_55_HDFCLIFE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbilife', inputDigest: P3B_55_SBILIFE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B-COMBINED-55-CA-VEDL-2026-12-27 candidate (6 corporate actions, 191 prices, VEDL FY24 debt split, 73/148 live valuations, 13/13 G1, 0 errors, 0 warnings)',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3B_BF_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3B_BF_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3B_BF_MARUTI_INPUT,
          P3B_BF_ROHLTD_INPUT,
          P3B_BF_SINCLAIR_INPUT,
          P3B_SUPP_APOLLOHOSP_INPUT,
          P3B_BF_CIPLA_INPUT,
          P3B_CA_DRREDDY_INPUT,
          P3B_CA_LALPATHLAB_INPUT,
          P3B_SUPP_MAXHEALTH_INPUT,
          P3B_SUPP_HCLTECH_INPUT,
          P3B_SUPP_PERSISTENT_INPUT,
          P3B_SUPP_TECHM_INPUT,
          P3B_SUPP_CUMMINS_INPUT,
          P3B_SIEMENS_SA_SIEMENS_INPUT,
          P3B_SUPP_TCI_INPUT,
          P3B_CA_LICI_INPUT,
          P3B_SUPP_ICICIGI_INPUT,
          P3B_SUPP_CESC_INPUT,
          P3B_SUPP_JSWENERGY_INPUT,
          P3B_UTL_GERC_TORNTPOWER_INPUT,
          P3B_SUPP_NATIONALUM_INPUT,
          P3B_SUPP_SAIL_INPUT,
          P3B_SUPP_SHREECEM_INPUT,
          P3B_SUPP_TATASTEEL_INPUT,
          P3B_SUPP_ULTRACEMCO_INPUT,
          P3B_CA_VEDL_INPUT,
          P3B_CA_HDFCAMC_INPUT,
          P3B_SUPP_ANGELONE_INPUT,
          P3B_SUPP_MOTILALOFS_INPUT,
          P3B_SUPP_NUVAMA_INPUT,
          P3B_AXISAMC_FY26_AXISAMC_INPUT,
          P3B_SUPP_BARODABNP_INPUT,
          P3B_SUPP_KOTAKAMC_INPUT,
          P3B_SUPP_SUNDARAMAMC_INPUT,
          P3B_COMPLETE_TATAAMC_INPUT,
          P3B_ND_BHARTIARTL_INPUT,
          P3B_ND_IDEA_INPUT,
          P3B_SUPP_TATACOMM_INPUT,
          P3B_ND_ONGC_INPUT,
          P3B_SUPP_OIL_INPUT,
          P3B_IOC_INPUT,
          P3B_HDFCBANK_INPUT,
          P3B_ICICIBANK_INPUT,
          P3B_SUPP_SBIN_INPUT,
          P3B_AUBANK_INPUT,
          P3B_RATEGAIN_RATEGAIN_INPUT,
          P3B_55_HDFCLIFE_INPUT,
          P3B_55_SBILIFE_INPUT,
        ]),
        datasetVersion: 'sha256:c4a4d17ee3f7d3196bc690291ff45611c32222420bbf8d04f84af34653450cc5',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-27',
    record: 'docs/integration/IID-O3-P3B-COMBINED-55-CA-ALL-PA-DECISION-2026-12-27.md',
    recordSha256: '67be12bade6a973a1770c87281b91448808d0003faab81391dc9d54f6f8deaa2',
    operativeText:
      'Personal-use operator declaration admitting the corporate-action-normalized `hdfcbank`, `motilalofs`, `siemens`, and `vedl` bundles under `evidence/real-issuer/P3B-COMBINED-55-CA-ALL-2026-12-27/ingest-input` together with the 51 unchanged bundles previously admitted under `P3B-COMBINED-55-CA-VEDL-2026-12-27`',
    instrument: 'OPERATOR_DECLARATION' as const,
    independentSourceRightsVerification: 'NONE_PERFORMED' as const,
    redistribution: 'NOT_AUTHORISED' as const,
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys', inputDigest: P2_INFOSYS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico', inputDigest: P2_MARICO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3B_BF_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3B_BF_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3B_BF_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3B_BF_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3B_BF_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3B_SUPP_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3B_BF_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3B_CA_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3B_CA_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3B_SUPP_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_SUPP_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_SUPP_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_SUPP_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_SUPP_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_CA2_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_SUPP_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_CA_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_SUPP_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_SUPP_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_SUPP_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_UTL_GERC_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_SUPP_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SUPP_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SUPP_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_SUPP_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_SUPP_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_CA2_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_CA_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_SUPP_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_CA2_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_SUPP_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_FY26_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_SUPP_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_SUPP_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUPP_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_COMPLETE_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_ND_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_ND_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_SUPP_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ND_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_SUPP_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_CA2_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SUPP_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rategain', inputDigest: P3B_RATEGAIN_RATEGAIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfclife', inputDigest: P3B_55_HDFCLIFE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbilife', inputDigest: P3B_55_SBILIFE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([
      Object.freeze({
        label: 'P3B-COMBINED-55-CA-ALL-2026-12-27 candidate (10 corporate actions, 191 prices, HDFCBANK/MOTILALOFS bonuses, SIEMENS/VEDL demergers, 13/13 G1, 0 errors, 0 warnings)',
        inputDigests: Object.freeze([
          P2_INFOSYS_INPUT,
          P2_MARICO_INPUT,
          P2_KEC_INPUT,
          P3B_BF_CHALET_INPUT,
          P3A_EIHOTEL_INPUT,
          P3A_HYUNDAI_INPUT,
          P3B_BF_INDHOTEL_INPUT,
          P3A_LEMONTREE_INPUT,
          P3B_BF_MARUTI_INPUT,
          P3B_BF_ROHLTD_INPUT,
          P3B_BF_SINCLAIR_INPUT,
          P3B_SUPP_APOLLOHOSP_INPUT,
          P3B_BF_CIPLA_INPUT,
          P3B_CA_DRREDDY_INPUT,
          P3B_CA_LALPATHLAB_INPUT,
          P3B_SUPP_MAXHEALTH_INPUT,
          P3B_SUPP_HCLTECH_INPUT,
          P3B_SUPP_PERSISTENT_INPUT,
          P3B_SUPP_TECHM_INPUT,
          P3B_SUPP_CUMMINS_INPUT,
          P3B_CA2_SIEMENS_INPUT,
          P3B_SUPP_TCI_INPUT,
          P3B_CA_LICI_INPUT,
          P3B_SUPP_ICICIGI_INPUT,
          P3B_SUPP_CESC_INPUT,
          P3B_SUPP_JSWENERGY_INPUT,
          P3B_UTL_GERC_TORNTPOWER_INPUT,
          P3B_SUPP_NATIONALUM_INPUT,
          P3B_SUPP_SAIL_INPUT,
          P3B_SUPP_SHREECEM_INPUT,
          P3B_SUPP_TATASTEEL_INPUT,
          P3B_SUPP_ULTRACEMCO_INPUT,
          P3B_CA2_VEDL_INPUT,
          P3B_CA_HDFCAMC_INPUT,
          P3B_SUPP_ANGELONE_INPUT,
          P3B_CA2_MOTILALOFS_INPUT,
          P3B_SUPP_NUVAMA_INPUT,
          P3B_AXISAMC_FY26_AXISAMC_INPUT,
          P3B_SUPP_BARODABNP_INPUT,
          P3B_SUPP_KOTAKAMC_INPUT,
          P3B_SUPP_SUNDARAMAMC_INPUT,
          P3B_COMPLETE_TATAAMC_INPUT,
          P3B_ND_BHARTIARTL_INPUT,
          P3B_ND_IDEA_INPUT,
          P3B_SUPP_TATACOMM_INPUT,
          P3B_ND_ONGC_INPUT,
          P3B_SUPP_OIL_INPUT,
          P3B_IOC_INPUT,
          P3B_CA2_HDFCBANK_INPUT,
          P3B_ICICIBANK_INPUT,
          P3B_SUPP_SBIN_INPUT,
          P3B_AUBANK_INPUT,
          P3B_RATEGAIN_RATEGAIN_INPUT,
          P3B_55_HDFCLIFE_INPUT,
          P3B_55_SBILIFE_INPUT,
        ]),
        datasetVersion: 'sha256:4ec0741e2a1683c9ed4b2b062071f6a03ae779aed5dc37f82c517b785bd30b9f',
      }),
    ]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2026-12-13',
    record: 'docs/integration/IID-O3-BANKING-V3-Q2-LOCAL-DECISION-2026-12-13.md',
    recordSha256: '1fe5ed079c332266e262deb4a6cac53e7c1a6622def9827faadd6ba6330925a4',
    operativeText: 'ADMITTED AS CANDIDATE INPUT FOR LOCAL PERSONAL USE',
    admittedInputs: Object.freeze([Object.freeze({label: 'banking-v3-q2fy27-delta.json', inputDigest: 'sha256:923b1de42596e8a303196f21d2d8e90f18c509989e536de3ef8395daad36d58b', establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([])})]),
    admittedDatasets: Object.freeze([]),
    restrictions: Object.freeze(['Local personal use only', 'Single user; local host only.', 'No commercial or production deployment.', 'No SaaS, multi-user, hosted or service-bureau use.', 'No redistribution', 'No re-licensing or transfer']),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2027-01-02',
    record: 'docs/integration/IID-O3-P7-PROD-REBUILD-55-DECISION-2027-01-02.md',
    recordSha256: '89fbde259a0e3b965beb2ec5f3f704d086a94e397fbf92a23279714892e14fe7',
    operativeText:
      'Personal-use operator declaration admitting the Phase 7 successor bundles `infosys` and `marico` (V5 variant) together with the 53 unchanged bundles previously admitted under `P3B-COMBINED-55-CA-ALL-2026-12-27`',
    instrument: 'OPERATOR_DECLARATION' as const,
    independentSourceRightsVerification: 'NONE_PERFORMED' as const,
    redistribution: 'NOT_AUTHORISED' as const,
    admittedInputs: Object.freeze([
      Object.freeze({ label: 'ingest-input infosys-successor', inputDigest: 'sha256:0113fb95614d067dbf50e03130fca738ec1136c00ea0d5f912d603b5d209b5f4', establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input marico-successor-v5', inputDigest: 'sha256:a04ed969f4062d408cee728915d7ce4cedf157fd03b30aecab1783f8df63a6f7', establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kec', inputDigest: P2_KEC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input chalet', inputDigest: P3B_BF_CHALET_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input eihotel', inputDigest: P3A_EIHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hyundai', inputDigest: P3A_HYUNDAI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input indhotel', inputDigest: P3B_BF_INDHOTEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lemontree', inputDigest: P3A_LEMONTREE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maruti', inputDigest: P3B_BF_MARUTI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rohltd', inputDigest: P3B_BF_ROHLTD_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sinclair', inputDigest: P3B_BF_SINCLAIR_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input apollohosp', inputDigest: P3B_SUPP_APOLLOHOSP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cipla', inputDigest: P3B_BF_CIPLA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input drreddy', inputDigest: P3B_CA_DRREDDY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lalpathlab', inputDigest: P3B_CA_LALPATHLAB_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input maxhealth', inputDigest: P3B_SUPP_MAXHEALTH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hcltech', inputDigest: P3B_SUPP_HCLTECH_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input persistent', inputDigest: P3B_SUPP_PERSISTENT_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input techm', inputDigest: P3B_SUPP_TECHM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cummins', inputDigest: P3B_SUPP_CUMMINS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input siemens', inputDigest: P3B_CA2_SIEMENS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tci', inputDigest: P3B_SUPP_TCI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input lici', inputDigest: P3B_CA_LICI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicigi', inputDigest: P3B_SUPP_ICICIGI_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input cesc', inputDigest: P3B_SUPP_CESC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input jswenergy', inputDigest: P3B_SUPP_JSWENERGY_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input torntpower', inputDigest: P3B_UTL_GERC_TORNTPOWER_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nationalum', inputDigest: P3B_SUPP_NATIONALUM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sail', inputDigest: P3B_SUPP_SAIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input shreecem', inputDigest: P3B_SUPP_SHREECEM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatasteel', inputDigest: P3B_SUPP_TATASTEEL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ultracemco', inputDigest: P3B_SUPP_ULTRACEMCO_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input vedl', inputDigest: P3B_CA2_VEDL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcamc', inputDigest: P3B_CA_HDFCAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input angelone', inputDigest: P3B_SUPP_ANGELONE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input motilalofs', inputDigest: P3B_CA2_MOTILALOFS_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input nuvama', inputDigest: P3B_SUPP_NUVAMA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input axisamc', inputDigest: P3B_AXISAMC_FY26_AXISAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input barodabnp', inputDigest: P3B_SUPP_BARODABNP_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input kotakamc', inputDigest: P3B_SUPP_KOTAKAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sundaramamc', inputDigest: P3B_SUPP_SUNDARAMAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tataamc', inputDigest: P3B_COMPLETE_TATAAMC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input bhartiartl', inputDigest: P3B_ND_BHARTIARTL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input idea', inputDigest: P3B_ND_IDEA_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input tatacomm', inputDigest: P3B_SUPP_TATACOMM_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ongc', inputDigest: P3B_ND_ONGC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input oil', inputDigest: P3B_SUPP_OIL_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input ioc', inputDigest: P3B_IOC_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfcbank', inputDigest: P3B_CA2_HDFCBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input icicibank', inputDigest: P3B_ICICIBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbin', inputDigest: P3B_SUPP_SBIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input aubank', inputDigest: P3B_AUBANK_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input rategain', inputDigest: P3B_RATEGAIN_RATEGAIN_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input hdfclife', inputDigest: P3B_55_HDFCLIFE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
      Object.freeze({ label: 'ingest-input sbilife', inputDigest: P3B_55_SBILIFE_INPUT, establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) }),
    ]),
    admittedDatasets: Object.freeze([]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
  Object.freeze({
    decision: 'O3',
    decisionDate: '2027-01-02',
    record: 'docs/integration/IID-O3-P7-BANKING-V3-Q2-REBOUND-DECISION-2027-01-02.md',
    recordSha256: '5fd2a94807b393c8cf579118c6109a984f576728ae42e45d66de82e69ebd6dfc',
    operativeText: 'ADMITTED AS CANDIDATE INPUT FOR LOCAL PERSONAL USE',
    instrument: 'OPERATOR_DECLARATION' as const,
    independentSourceRightsVerification: 'NONE_PERFORMED' as const,
    redistribution: 'NOT_AUTHORISED' as const,
    admittedInputs: Object.freeze([Object.freeze({ label: 'banking-v3-q2fy27-delta.json', inputDigest: 'sha256:21b08b8a5a5cf95d10bca0d00e507cfde477c9f0393e713e7feb56e58f2debaa', establishedBy: 'STATED' as const, datasetVersionsAlone: Object.freeze([]) })]),
    admittedDatasets: Object.freeze([]),
    restrictions: Object.freeze([
      'Local personal use only',
      'Single user; local host only.',
      'No commercial or production deployment.',
      'No SaaS, multi-user, hosted or service-bureau use.',
      'No redistribution',
      'No re-licensing or transfer',
    ]),
  }),
]);

/**
 * The reference a rights declaration carries: which record, pinned by its bytes, and which inputs it admits.
 *
 * `instrument`, `independentSourceRightsVerification` and `redistribution` each have ONE permitted value. They
 * are written out because they are what a reader would otherwise have to assume, and they are closed so that a
 * manifest cannot use this member to claim a verification, or a right to redistribute, that no record grants.
 */
export interface AuthorizationReference {
  readonly decision: string;
  readonly decisionDate: string;
  readonly record: string;
  readonly recordSha256: string;
  readonly operativeText: string;
  /** The record is the operator's own declaration. It is not a licence and not a third party's permission. */
  readonly instrument: 'OPERATOR_DECLARATION';
  /** No review of a third party's terms is claimed by the record or by this reference. */
  readonly independentSourceRightsVerification: 'NOT_CLAIMED';
  /** Redistribution of the inputs, of the dataset and of anything computed from it is not authorised. */
  readonly redistribution: 'NOT_AUTHORISED';
  readonly restrictions: readonly string[];
  /**
   * The input digest of EVERY bundle of this dataset that the record admits, in the order the bundles were
   * supplied. Never empty. Digests only: a directory is not an identity and is never written here.
   */
  readonly inputDigests: readonly string[];
}

/** Why a citation was refused. Each code names one way a citation can fail. */
export type AuthorizationRefusalCode =
  /** The named file could not be read. */
  | 'RECORD_UNREADABLE'
  /** The file's bytes are not those of any record this build lists. */
  | 'RECORD_NOT_KNOWN'
  /** The same record was named more than once. */
  | 'RECORD_CITED_TWICE'
  /** An input bundle is admitted by none of the cited records. */
  | 'INPUT_NOT_ADMITTED'
  /** A cited record states the dataset the inputs produce, and this build produced another. */
  | 'DATASET_NOT_STATED'
  /** A cited record admits none of the run's input bundles. */
  | 'RECORD_ADMITS_NO_INPUT'
  /** A reference read from a declaration or manifest is malformed or does not agree with the record list. */
  | 'REFERENCE_INVALID';

export class AuthorizationReferenceError extends Error {
  constructor(
    readonly code: AuthorizationRefusalCode,
    message: string,
  ) {
    super(message);
    this.name = 'AuthorizationReferenceError';
  }
}

const SHA256_HEX = /^[0-9a-f]{64}$/;
const DIGEST = /^sha256:[0-9a-f]{64}$/;

/** SHA-256 of a record's exact bytes, lower-case hex. */
export function authorizationRecordSha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** The listed record with these bytes, or `undefined`. */
export function findAuthorizationRecord(recordSha256: string): AuthorizationRecord | undefined {
  return AUTHORIZATION_RECORDS.find((entry) => entry.recordSha256 === recordSha256);
}

function describeKnownRecords(): string {
  return AUTHORIZATION_RECORDS.map((entry) => `${entry.record} (sha256 ${entry.recordSha256})`).join('; ');
}

/** A record file the operator named on the command line, with the bytes that were read from it. */
export interface CitedRecordFile {
  /** The path as the operator supplied it. Used in messages only; it is never written to a manifest. */
  readonly suppliedPath: string;
  readonly bytes: Uint8Array;
}

/** One input bundle of a run, as far as a citation needs it. */
export interface CitableInput {
  /** The input directory. Used in messages only; it is never written into a reference. */
  readonly inputDir: string;
  readonly inputDigest: string;
  /**
   * The dataset version this bundle alone produces under this build. A function, because it costs a build and
   * is needed only when a cited record states that version.
   */
  readonly datasetVersion: () => string;
}

function referenceOf(record: AuthorizationRecord, inputDigests: readonly string[]): AuthorizationReference {
  return {
    decision: record.decision,
    decisionDate: record.decisionDate,
    record: record.record,
    recordSha256: record.recordSha256,
    operativeText: record.operativeText,
    instrument: 'OPERATOR_DECLARATION',
    independentSourceRightsVerification: 'NOT_CLAIMED',
    redistribution: 'NOT_AUTHORISED',
    restrictions: [...record.restrictions],
    inputDigests: [...inputDigests],
  };
}

function admittedInputOf(record: AuthorizationRecord, inputDigest: string): AdmittedInput | undefined {
  return record.admittedInputs.find((entry) => entry.inputDigest === inputDigest);
}

/**
 * Check a citation and build the references to record. Throws before anything can be written.
 *
 * Every input bundle must be admitted by at least one of the cited records, and every cited record must admit
 * at least one input bundle. Both halves matter: the first stops a record being stretched over data it does not
 * admit, the second stops a manifest naming a record that has nothing to do with it.
 *
 * A reference lists EVERY input bundle of the run that its record admits, in the order the bundles were
 * supplied. Nothing is attributed or chosen: a bundle that two cited records admit is listed under both, because
 * both statements are true. The references come back in the order of the record list. So the result depends on
 * WHICH records were named and on nothing else, not even the order in which they were named.
 *
 * The dataset a whole run produces is checked where it is known, in `authorizationReferenceFindings`.
 */
export function citeAuthorizationRecords(
  cited: readonly CitedRecordFile[],
  inputs: readonly CitableInput[],
): readonly AuthorizationReference[] {
  const named: AuthorizationRecord[] = [];
  for (const file of cited) {
    const sha256 = authorizationRecordSha256(file.bytes);
    const record = findAuthorizationRecord(sha256);
    if (record === undefined) {
      throw new AuthorizationReferenceError(
        'RECORD_NOT_KNOWN',
        `${file.suppliedPath} is not an authorization record this build lists (sha256 ${sha256}). ` +
          `Listed records: ${describeKnownRecords()}. A record whose bytes differ, including line endings ` +
          'changed by a checkout, is not the listed record. Nothing was written.',
      );
    }
    if (named.includes(record)) {
      throw new AuthorizationReferenceError(
        'RECORD_CITED_TWICE',
        `${record.record} was named more than once. Name each record once. Nothing was written.`,
      );
    }
    named.push(record);
  }
  // The order of the record list, whatever the order of naming.
  const records = AUTHORIZATION_RECORDS.filter((record) => named.includes(record));

  const digestsByRecord = new Map<AuthorizationRecord, string[]>(records.map((record) => [record, []]));
  for (const input of inputs) {
    const admitting = records.filter((candidate) => admittedInputOf(candidate, input.inputDigest) !== undefined);
    if (admitting.length === 0) {
      throw new AuthorizationReferenceError(
        'INPUT_NOT_ADMITTED',
        `${input.inputDir} (input digest ${input.inputDigest}) is not an input that ` +
          `${records.map((candidate) => candidate.record).join(' or ')} admits. Admission is per exact digest ` +
          'and is not inherited by name, issuer or directory; a restated or re-digested bundle needs a fresh ' +
          'declaration. Nothing was written. Run without --authorization-record to record only that the ' +
          'operator supplied these files.',
      );
    }
    for (const record of admitting) {
      const admitted = admittedInputOf(record, input.inputDigest)!;
      if (admitted.datasetVersionsAlone.length > 0) {
        const produced = input.datasetVersion();
        if (!admitted.datasetVersionsAlone.includes(produced)) {
          throw new AuthorizationReferenceError(
            'DATASET_NOT_STATED',
            `${input.inputDir} is the input ${record.record} admits as ${admitted.label}, and that record states ` +
              `the dataset it produces alone (${admitted.datasetVersionsAlone.join(' or ')}). Under this build and ` +
              `these options it produces ${produced}. A different dataset digest is not what was admitted. ` +
              'Nothing was written.',
          );
        }
      }
      digestsByRecord.get(record)!.push(input.inputDigest);
    }
  }

  for (const record of records) {
    if (digestsByRecord.get(record)!.length === 0) {
      throw new AuthorizationReferenceError(
        'RECORD_ADMITS_NO_INPUT',
        `${record.record} admits none of the input bundles of this run, so this dataset cannot name it. ` +
          'Nothing was written.',
      );
    }
  }

  return records.map((record) => referenceOf(record, digestsByRecord.get(record)!));
}

/**
 * The basis text of a declaration that cites records. It names each record and its bytes instead of a directory,
 * so it is the same in every checkout.
 */
export function authorizationBasisOf(references: readonly AuthorizationReference[]): string {
  return references
    .map(
      (reference) =>
        `operator’s declaration recorded as decision ${reference.decision} of ${reference.decisionDate} in ` +
        `${reference.record} (sha256 ${reference.recordSha256}), which admits ` +
        `${String(reference.inputDigests.length)} input bundle(s) of this dataset by digest`,
    )
    .join('; ');
}

/**
 * A one-line, reader-facing account of what the cited records are and are not.
 *
 * It repeats the three limits a reader would otherwise have to look up: whose statement this is, that it is not
 * a verification, and that redistribution is not authorised.
 */
export function authorizationReferenceStatement(references: readonly AuthorizationReference[]): string {
  const cited = references
    .map(
      (reference) =>
        `decision ${reference.decision} of ${reference.decisionDate} (${reference.record}, sha256 ` +
        `${reference.recordSha256}), which admits ${String(reference.inputDigests.length)} input bundle(s) of this dataset by digest`,
    )
    .join('; ');
  return (
    `The rights declaration of this dataset cites ${cited}. Each cited record is the operator’s own declaration ` +
    'for local personal use. It is not an independent verification of any third party’s rights, and ' +
    'redistribution is not authorised.'
  );
}

function fail(message: string): never {
  throw new AuthorizationReferenceError('REFERENCE_INVALID', message);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertExactKeys(value: Record<string, unknown>, keys: readonly string[], where: string): void {
  const found = Object.keys(value).sort();
  const wanted = [...keys].sort();
  if (found.length !== wanted.length || found.some((key, index) => key !== wanted[index])) {
    fail(`${where} must carry exactly ${wanted.join(', ')}; found ${found.join(', ')}`);
  }
}

const REFERENCE_KEYS = [
  'decision',
  'decisionDate',
  'record',
  'recordSha256',
  'operativeText',
  'instrument',
  'independentSourceRightsVerification',
  'redistribution',
  'restrictions',
  'inputDigests',
] as const;

/**
 * Validate the references of a declaration, as written or as read. A reference is REFUSED, never repaired.
 *
 * A reference must be exactly what this build writes for a listed record: the record's own identity, operative
 * text and restrictions, the three fixed limits, and input digests that the record admits. That is what stops a
 * hand-edited manifest from citing a record with digests the record does not admit, from dropping a
 * restriction, or from using this member to claim a verification or a right to redistribute.
 *
 * Refusing an unknown record is deliberate. A manifest that names a record this build cannot check is not
 * shown as if it had been checked.
 */
export function assertAuthorizationReferences(value: unknown): readonly AuthorizationReference[] {
  if (!Array.isArray(value) || value.length === 0) {
    fail('authorizationReferences must be a non-empty list; leave the member out when no record is cited');
  }
  const seenRecords = new Set<string>();
  let lastPosition = -1;
  return value.map((entry: unknown, index): AuthorizationReference => {
    const where = `authorizationReferences[${String(index)}]`;
    if (!isPlainObject(entry)) fail(`${where} must be an object`);
    assertExactKeys(entry, REFERENCE_KEYS, where);
    const recordSha256 = entry.recordSha256;
    if (typeof recordSha256 !== 'string' || !SHA256_HEX.test(recordSha256)) {
      fail(`${where}.recordSha256 must be 64 lower-case hex characters`);
    }
    const record = findAuthorizationRecord(recordSha256);
    if (record === undefined) {
      fail(
        `${where} names a record this build does not list (${String(entry.record)}, sha256 ${recordSha256}); ` +
          `listed records: ${describeKnownRecords()}`,
      );
    }
    if (seenRecords.has(record.recordSha256)) fail(`${where}: ${record.record} is cited more than once`);
    seenRecords.add(record.recordSha256);
    // One form only: the order of the record list. The order in which records were named decides nothing.
    const position = AUTHORIZATION_RECORDS.indexOf(record);
    if (position < lastPosition) {
      fail(`${where}: references must be in the order of the record list (the order of decision); ${record.record} is out of order`);
    }
    lastPosition = position;

    const expected = referenceOf(record, []);
    for (const key of ['decision', 'decisionDate', 'record', 'operativeText'] as const) {
      if (entry[key] !== expected[key]) {
        fail(`${where}.${key} must be "${expected[key]}" for ${record.record}; found "${String(entry[key])}"`);
      }
    }
    if (entry.instrument !== 'OPERATOR_DECLARATION') {
      fail(`${where}.instrument must be OPERATOR_DECLARATION: the record is the operator’s own declaration`);
    }
    if (entry.independentSourceRightsVerification !== 'NOT_CLAIMED') {
      fail(`${where}.independentSourceRightsVerification must be NOT_CLAIMED: no record claims such a review`);
    }
    if (entry.redistribution !== 'NOT_AUTHORISED') {
      fail(`${where}.redistribution must be NOT_AUTHORISED: no listed record authorises redistribution`);
    }
    const restrictions = entry.restrictions;
    if (
      !Array.isArray(restrictions) ||
      restrictions.length !== record.restrictions.length ||
      restrictions.some((label: unknown, position) => label !== record.restrictions[position])
    ) {
      fail(`${where}.restrictions must be exactly the restrictions of ${record.record}, in the record’s order`);
    }
    const digestsValue = entry.inputDigests;
    if (!Array.isArray(digestsValue) || digestsValue.length === 0) {
      fail(`${where}.inputDigests must list at least one input bundle the record admits`);
    }
    // Within one reference a bundle is listed once. Two references may list the same bundle: two records can
    // admit it, and each reference lists every bundle its own record admits.
    const seenInputs = new Set<string>();
    const inputDigests = digestsValue.map((digest: unknown, at): string => {
      if (typeof digest !== 'string' || !DIGEST.test(digest)) {
        fail(`${where}.inputDigests[${String(at)}] must be sha256:<64 hex>`);
      }
      if (admittedInputOf(record, digest) === undefined) {
        fail(`${where}: ${record.record} does not admit input digest ${digest}`);
      }
      if (seenInputs.has(digest)) fail(`${where}: input digest ${digest} is listed more than once`);
      seenInputs.add(digest);
      return digest;
    });
    return referenceOf(record, inputDigests);
  });
}

/** The parts of a manifest that the references must agree with. */
export interface AuthorizationReferenceContext {
  readonly datasetVersion: string;
  /** `manifest.inputs`: the per-bundle provenance of a multi-input run, absent for a single-bundle run. */
  readonly inputs?: readonly { readonly inputDigest: string }[];
}

/**
 * Where a manifest's references disagree with the manifest itself. Empty means they agree.
 *
 * - A manifest that records per-bundle provenance: every recorded bundle must be listed by at least one
 *   reference, no reference may list a bundle the manifest does not record, and each reference must list EVERY
 *   recorded bundle its record admits, in the recorded order. A reference is therefore a fact about the record
 *   and the dataset, with nothing left to choose.
 * - A manifest that records none came from a single bundle, so every reference lists that one bundle.
 * - Where a record admits every input of the dataset and states the dataset that exactly those inputs produce,
 *   the manifest's dataset version must be that dataset. That holds whether or not another record is cited as
 *   well. The check is bound to the content, because the reader recomputes the dataset version from the files:
 *   a citation pasted onto another dataset fails it.
 *
 * What cannot be rechecked from a dataset is an input digest: the inputs are not in the dataset. Where no cited
 * record states a dataset for the inputs, the citation is therefore as reliable as the manifest that states it,
 * like the manifest's other audit fields, and no more.
 */
export function authorizationReferenceFindings(
  references: readonly AuthorizationReference[],
  context: AuthorizationReferenceContext,
): readonly string[] {
  const findings: string[] = [];
  const cited = [...new Set(references.flatMap((reference) => [...reference.inputDigests]))];
  const recorded = (context.inputs ?? []).map((entry) => entry.inputDigest);
  if (recorded.length > 0) {
    const missing = recorded.filter((digest) => !cited.includes(digest));
    const extra = cited.filter((digest) => !recorded.includes(digest));
    if (missing.length > 0) {
      findings.push(`recorded input bundle(s) not admitted by any cited record: ${missing.join(', ')}`);
    }
    if (extra.length > 0) {
      findings.push(`cited record(s) name input bundle(s) this manifest does not record: ${extra.join(', ')}`);
    }
    if (findings.length === 0) {
      for (const reference of references) {
        const record = findAuthorizationRecord(reference.recordSha256);
        if (record === undefined) continue;
        const admitted = recorded.filter((digest) => admittedInputOf(record, digest) !== undefined);
        if (
          admitted.length !== reference.inputDigests.length ||
          admitted.some((digest, at) => digest !== reference.inputDigests[at])
        ) {
          findings.push(
            `${reference.record} admits ${String(admitted.length)} of the input bundle(s) this manifest records and ` +
              `is cited for ${String(reference.inputDigests.length)}; a reference lists every recorded bundle its ` +
              'record admits, in the recorded order',
          );
        }
      }
    }
  } else if (cited.length !== 1) {
    findings.push(
      `the manifest records no per-bundle provenance, so it was built from one bundle, but the cited records name ${String(cited.length)}`,
    );
  }
  if (findings.length > 0) return findings;

  // The dataset the inputs produce, where a record states it. A record's statement applies when the record
  // admits EVERY input of the dataset: the dataset is then built from nothing else. Another record being cited
  // as well does not change that, so naming a second record cannot avoid this check.
  const whole = recorded.length > 0 ? recorded : cited;
  const wholeSet = [...whole].sort().join(' ');
  for (const reference of references) {
    const record = findAuthorizationRecord(reference.recordSha256);
    if (record === undefined || [...reference.inputDigests].sort().join(' ') !== wholeSet) continue;
    const stated: string[] = [];
    if (whole.length === 1) {
      stated.push(...(admittedInputOf(record, whole[0]!)?.datasetVersionsAlone ?? []));
    }
    for (const dataset of record.admittedDatasets) {
      if ([...dataset.inputDigests].sort().join(' ') === wholeSet) stated.push(dataset.datasetVersion);
    }
    if (stated.length > 0 && !stated.includes(context.datasetVersion)) {
      findings.push(
        `${reference.record} states that exactly these inputs produce dataset ${stated.join(' or ')}, and this ` +
          `dataset is ${context.datasetVersion}`,
      );
    }
  }
  return findings;
}

/** Throw when a manifest's references disagree with the manifest. See `authorizationReferenceFindings`. */
export function assertAuthorizationReferencesAgree(
  references: readonly AuthorizationReference[],
  context: AuthorizationReferenceContext,
): void {
  const findings = authorizationReferenceFindings(references, context);
  if (findings.length > 0) {
    fail(`the authorization references do not agree with the manifest that carries them: ${findings.join('; ')}`);
  }
}
