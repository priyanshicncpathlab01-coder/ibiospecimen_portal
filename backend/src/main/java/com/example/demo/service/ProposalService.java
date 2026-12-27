package com.example.demo.service;

import com.example.demo.dto.AddressResponse;
import com.example.demo.dto.LegalEntityResponse;
import com.example.demo.dto.ProposalOptionsResponse;
import com.example.demo.dto.ProposalOptionsResponse.AttachmentRules;
import com.example.demo.dto.ProposalOptionsResponse.ShippingAddressOption;
import com.example.demo.dto.ProposalOptionsResponse.TaxCategoryOption;
import com.example.demo.dto.ProposalRequest;
import com.example.demo.dto.ProposalResponse;
import com.example.demo.dto.ProposalSummaryResponse;
import com.example.demo.dto.SpecimenRequestResponse;
import com.example.demo.entity.AddressSnapshot;
import com.example.demo.entity.CollectionLineItem;
import com.example.demo.entity.LegalEntity;
import com.example.demo.entity.Organization;
import com.example.demo.entity.OrganizationProfile;
import com.example.demo.entity.Proposal;
import com.example.demo.entity.ProposalLineItem;
import com.example.demo.entity.ProposalStatus;
import com.example.demo.entity.QuestionnaireChoice;
import com.example.demo.entity.RequestStatus;
import com.example.demo.entity.SpecimenRequest;
import com.example.demo.entity.TaxCategory;
import com.example.demo.exception.ProposalNotEditableException;
import com.example.demo.exception.ProposalNotFoundException;
import com.example.demo.exception.ProposalValidationException;
import com.example.demo.repository.CollectionLineItemRepository;
import com.example.demo.repository.LegalEntityRepository;
import com.example.demo.repository.OrganizationProfileRepository;
import com.example.demo.repository.ProposalAttachmentRepository;
import com.example.demo.repository.ProposalRepository;
import com.example.demo.repository.SpecimenRequestRepository;
import com.example.demo.repository.TaxCategoryRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Proposals of one organization (Proposal tab). The organization always comes from the session, so a proposal id of
 * another company answers 404. Drafts may be saved partially complete; every save still checks formats and limits
 * (no negative prices, discount 0–100, ...) and recalculates all amounts with ProposalPricing. Submitting checks every
 * mandatory field and the required ICF attachment, then locks the proposal.
 */
@Service
public class ProposalService {

    /** Key of the organization's registered address in the "Choose a shipping address" list. */
    static final String REGISTERED_ADDRESS = "REGISTERED";

    private static final BigDecimal MAX_QUANTITY = BigDecimal.valueOf(1_000_000);
    private static final BigDecimal MAX_AMOUNT = BigDecimal.valueOf(1_000_000_000);
    private static final int MAX_TURNAROUND = 100_000;
    // Requests that no longer accept proposals
    private static final Set<RequestStatus> CLOSED_REQUEST_STATUSES = Set.of(RequestStatus.CANCELLED, RequestStatus.REJECTED);

    private final ProposalRepository proposalRepository;
    private final ProposalAttachmentRepository attachmentRepository;
    private final LegalEntityRepository legalEntityRepository;
    private final TaxCategoryRepository taxCategoryRepository;
    private final SpecimenRequestRepository requestRepository;
    private final OrganizationProfileRepository profileRepository;
    private final CollectionLineItemRepository requestLineRepository;
    private final BigDecimal transactionFeePercent;

    public ProposalService(ProposalRepository proposalRepository,
                           ProposalAttachmentRepository attachmentRepository,
                           LegalEntityRepository legalEntityRepository,
                           TaxCategoryRepository taxCategoryRepository,
                           SpecimenRequestRepository requestRepository,
                           OrganizationProfileRepository profileRepository,
                           CollectionLineItemRepository requestLineRepository,
                           @Value("${app.proposals.supplier-transaction-fee-percent:6.5}") BigDecimal transactionFeePercent) {
        if (transactionFeePercent.signum() < 0 || transactionFeePercent.compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new IllegalStateException("app.proposals.supplier-transaction-fee-percent must be between 0 and 100");
        }
        this.proposalRepository = proposalRepository;
        this.attachmentRepository = attachmentRepository;
        this.legalEntityRepository = legalEntityRepository;
        this.taxCategoryRepository = taxCategoryRepository;
        this.requestRepository = requestRepository;
        this.profileRepository = profileRepository;
        this.requestLineRepository = requestLineRepository;
        this.transactionFeePercent = transactionFeePercent.setScale(2, java.math.RoundingMode.HALF_UP);
    }

    @Transactional(readOnly = true)
    public ProposalOptionsResponse options(Organization org) {
        List<TaxCategoryOption> taxCategories = taxCategoryRepository.findByActiveTrueOrderByNameAsc().stream()
                .map(t -> new TaxCategoryOption(t.getId(), t.getCode(), t.getName(), t.getDescription()))
                .toList();
        List<ShippingAddressOption> shipping = shippingAddresses(org).entrySet().stream()
                .map(e -> new ShippingAddressOption(e.getKey(), AddressResponse.from(e.getValue())))
                .toList();
        List<LegalEntityResponse> entities = legalEntityRepository.findByOrganizationIdOrderByLegalNameAsc(org.getId())
                .stream().map(LegalEntityResponse::from).toList();
        AttachmentRules rules = new AttachmentRules(ProposalOptions.MAX_ATTACHMENTS, ProposalOptions.MAX_ATTACHMENT_BYTES,
                ProposalOptions.ATTACHMENT_TYPES.keySet().stream().sorted().toList());
        return new ProposalOptionsResponse(transactionFeePercent, ProposalOptions.CURRENCIES, taxCategories, shipping,
                entities, rules);
    }

    @Transactional(readOnly = true)
    public List<ProposalSummaryResponse> list(Long organizationId) {
        return proposalRepository.findByOrganizationIdOrderByUpdatedAtDesc(organizationId).stream()
                .map(p -> new ProposalSummaryResponse(p.getId(), p.getStatus(), p.getProposalType(), p.getCurrency(),
                        p.getTotalAmount(), p.getLineItems().size(),
                        p.getLineItems().isEmpty() ? null : p.getLineItems().get(0).getTitle(),
                        p.getUpdatedAt(), p.getSubmittedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public ProposalResponse get(Long organizationId, Long proposalId) {
        return toResponse(find(organizationId, proposalId));
    }

    @Transactional
    public ProposalResponse createDraft(Organization org, ProposalRequest body, String email) {
        Proposal proposal = new Proposal();
        proposal.setOrganization(org);
        proposal.setStatus(ProposalStatus.DRAFT);
        proposal.setCreatedByEmail(email);
        apply(proposal, org, body, false);
        proposal.setUpdatedByEmail(email);
        return toResponse(proposalRepository.saveAndFlush(proposal));
    }

    @Transactional
    public ProposalResponse updateDraft(Long organizationId, Long proposalId, ProposalRequest body, String email) {
        Proposal proposal = findDraft(organizationId, proposalId);
        apply(proposal, proposal.getOrganization(), body, false);
        proposal.setUpdatedByEmail(email);
        return toResponse(proposalRepository.saveAndFlush(proposal));
    }

    /**
     * Saves the body and submits in one transaction, after checking every mandatory field. Only a DRAFT can be
     * submitted, so a repeated submit answers 409; two concurrent submits are stopped by the @Version check.
     */
    @Transactional
    public ProposalResponse submit(Long organizationId, Long proposalId, ProposalRequest body, String email) {
        Proposal proposal = findDraft(organizationId, proposalId);
        apply(proposal, proposal.getOrganization(), body, true);
        proposal.setUpdatedByEmail(email);
        proposal.setStatus(ProposalStatus.SUBMITTED);
        proposal.setSubmittedAt(LocalDateTime.now());
        proposal.setSubmittedByEmail(email);
        // The linked request moves on in the existing workflow: PENDING -> PROPOSAL_SUBMITTED. Later states (under
        // review, approved, ...) are left as they are. Only the status changes; the request's Collection Requirements,
        // line items and pricing are never touched. Same transaction, so a failed submit leaves the status unchanged.
        // A single conditional UPDATE, so it can't overwrite a concurrent change (e.g. a cancel) of the request.
        Proposal result = proposalRepository.saveAndFlush(proposal);
        if (result.getRequest() != null) {
            requestRepository.markProposalSubmitted(result.getRequest().getId(), LocalDateTime.now());
        }
        return toResponse(result);
    }

    /** The organization's shipping addresses by key. Today that is the registered address of the company profile. */
    Map<String, AddressSnapshot> shippingAddresses(Organization org) {
        Map<String, AddressSnapshot> result = new LinkedHashMap<>();
        profileRepository.findByOrganizationId(org.getId())
                .map(OrganizationProfile::getAddress)
                .filter(address -> !address.isBlank())
                .ifPresent(address -> result.put(REGISTERED_ADDRESS, new AddressSnapshot(org.getOrganizationName(),
                        address.trim(), org.getCity(), org.getStateProvince(), null, org.getCountry())));
        return result;
    }

    Proposal find(Long organizationId, Long proposalId) {
        return proposalRepository.findByIdAndOrganizationId(proposalId, organizationId)
                .orElseThrow(ProposalNotFoundException::new);
    }

    Proposal findDraft(Long organizationId, Long proposalId) {
        Proposal proposal = find(organizationId, proposalId);
        if (proposal.getStatus() != ProposalStatus.DRAFT) {
            throw new ProposalNotEditableException();
        }
        return proposal;
    }

    // ------------------------------------------------------------------------------------------------------------
    // Validation and mapping
    // ------------------------------------------------------------------------------------------------------------

    /** Checks the body (mandatory fields only when submitting), then copies it onto the proposal and recalculates. */
    void apply(Proposal p, Organization org, ProposalRequest body, boolean submitting) {
        Map<String, String> errors = new LinkedHashMap<>();

        // ---- Request, type, tax category ----
        SpecimenRequest request = null;
        if (body.getRequestId() != null) {
            request = requestRepository.findByIdAndOrganizationId(body.getRequestId(), org.getId()).orElse(null);
            if (request == null) {
                errors.put("requestId", "Choose one of your company requests");
            } else if (submitting && CLOSED_REQUEST_STATUSES.contains(request.getStatus())) {
                errors.put("requestId", "This request was " + request.getStatus().name().toLowerCase(Locale.ROOT)
                        + ", so proposals can no longer be submitted against it");
            }
        }
        if (submitting && body.getProposalType() == null) {
            errors.put("proposalType", "Choose a proposal type");
        }
        TaxCategory taxCategory = null;
        if (body.getTaxCategoryId() != null) {
            taxCategory = taxCategoryRepository.findByIdAndActiveTrue(body.getTaxCategoryId()).orElse(null);
            if (taxCategory == null) {
                errors.put("taxCategoryId", "Choose a tax category from the list");
            }
        } else if (submitting && taxCategoryRepository.existsByActiveTrue()) {
            errors.put("taxCategoryId", "Choose a tax category");
        }

        // ---- Pricing ----
        String currency = body.getCurrency() == null || body.getCurrency().isBlank()
                ? ProposalOptions.DEFAULT_CURRENCY : body.getCurrency().trim().toUpperCase(Locale.ROOT);
        if (!ProposalOptions.CURRENCIES.contains(currency)) {
            errors.put("currency", "Choose a currency from the list");
            currency = ProposalOptions.DEFAULT_CURRENCY;
        }
        int minor = ProposalPricing.minorUnits(currency);

        List<ProposalRequest.LineItem> items = body.getLineItems() == null ? List.of() : body.getLineItems();
        if (items.isEmpty()) {
            errors.put("lineItems", "Add at least one line item");
        }
        // Lines quoting the request's own line items (Request page › Create Proposal), index-aligned with items
        List<CollectionLineItem> quoted = requestLines(errors, request, items);
        for (int i = 0; i < items.size(); i++) {
            ProposalRequest.LineItem item = items.get(i);
            String path = "lineItems." + i + ".";
            // A quoted line's product type and description are the request's own, so they are not asked for here
            if (submitting && quoted == null && isBlank(item.getTitle())) {
                errors.put(path + "title", "Enter a title");
            }
            if (submitting && quoted == null && isBlank(item.getDescription())) {
                errors.put(path + "description", "Enter a description");
            }
            checkQuantity(errors, path + "quantity", item.getQuantity(), submitting);
            if (quoted != null && item.getQuantity() != null && !errors.containsKey(path + "quantity")
                    && decimals(item.getQuantity()) > 0) {
                errors.put(path + "quantity", "Enter a positive whole number");
            }
            checkAmount(errors, path + "basePrice", item.getBasePrice(), minor, submitting,
                    quoted == null ? "Enter a base price" : "Enter a unit price");
        }

        BigDecimal discount = body.getDiscountPercent() == null ? BigDecimal.ZERO : body.getDiscountPercent();
        if (discount.signum() < 0 || discount.compareTo(BigDecimal.valueOf(100)) > 0) {
            errors.put("discountPercent", "Discount must be between 0 and 100%");
        } else if (decimals(discount) > 2) {
            errors.put("discountPercent", "Use at most 2 decimal places");
        }
        BigDecimal shipping = body.isFreeShipping() || body.getShippingCost() == null ? BigDecimal.ZERO : body.getShippingCost();
        checkAmount(errors, "shippingCost", shipping, minor, false, null);
        BigDecimal tax = body.getTaxAmount() == null ? BigDecimal.ZERO : body.getTaxAmount();
        checkAmount(errors, "taxAmount", tax, minor, false, null);

        // ---- Addresses ----
        AddressSnapshot shippingAddress = null;
        String shippingKey = trimToNull(body.getShippingAddressKey());
        if (shippingKey != null) {
            shippingAddress = shippingAddresses(org).get(shippingKey);
            if (shippingAddress == null) {
                errors.put("shippingAddressKey", "Choose one of your shipping addresses");
            }
        }
        LegalEntity legalEntity = null;
        if (body.getLegalEntityId() != null) {
            legalEntity = legalEntityRepository.findByIdAndOrganizationId(body.getLegalEntityId(), org.getId()).orElse(null);
            if (legalEntity == null) {
                errors.put("legalEntityId", "Choose one of your legal entities");
            }
        }

        // ---- Turnaround & expiry ----
        Integer min = body.getTurnaroundMin();
        Integer max = body.getTurnaroundMax();
        checkTurnaround(errors, "turnaroundMin", min, submitting, "Enter the minimum turnaround");
        checkTurnaround(errors, "turnaroundMax", max, submitting, "Enter the maximum turnaround");
        if (min != null && max != null && min >= 0 && max >= 0 && max < min) {
            errors.put("turnaroundMax", "Maximum can't be less than the minimum");
        }
        if (submitting && body.getTurnaroundUnit() == null) {
            errors.put("turnaroundUnit", "Choose the units");
        }
        LocalDate expiration = body.isNoExpiration() ? null : body.getExpirationDate();
        if (submitting && !body.isNoExpiration()) {
            if (expiration == null) {
                errors.put("expirationDate", "Choose an expiration date, or tick “This proposal does not expire”");
            } else if (expiration.isBefore(earliestToday())) {
                errors.put("expirationDate", "The expiration date can't be in the past");
            }
        }

        // ---- Questionnaire ----
        ProposalRequest.Questionnaire q = body.getQuestionnaire() == null ? new ProposalRequest.Questionnaire() : body.getQuestionnaire();
        Set<QuestionnaireChoice> choices = new HashSet<>();
        multi(errors, "questionnaire.consentStatuses", ProposalOptions.Q_CONSENT, q.getConsentStatuses(), submitting, choices);
        Set<String> ethics = multi(errors, "questionnaire.ethicalApprovals", ProposalOptions.Q_ETHICS, q.getEthicalApprovals(), submitting, choices);
        Set<String> countries = multi(errors, "questionnaire.collectionCountries", ProposalOptions.Q_COUNTRIES, q.getCollectionCountries(), submitting, choices);
        multi(errors, "questionnaire.donorAgeCategories", ProposalOptions.Q_AGE, q.getDonorAgeCategories(), submitting, choices);

        String icf = single(errors, "questionnaire.icfProvision", q.getIcfProvision(), ProposalOptions.ICF_PROVISION, submitting);
        String restricted = single(errors, "questionnaire.usageRestricted", q.getUsageRestricted(), ProposalOptions.YES_NO, submitting);
        String postMortem = single(errors, "questionnaire.postMortem", q.getPostMortem(), ProposalOptions.POST_MORTEM, submitting);
        String health = single(errors, "questionnaire.healthState", q.getHealthState(), ProposalOptions.HEALTH_STATE, submitting);
        String vulnerable = single(errors, "questionnaire.vulnerablePopulation", q.getVulnerablePopulation(), ProposalOptions.VULNERABLE, submitting);
        String pathogen = single(errors, "questionnaire.pathogenTesting", q.getPathogenTesting(), ProposalOptions.PATHOGEN, submitting);
        String anonymization = single(errors, "questionnaire.anonymization", q.getAnonymization(), ProposalOptions.ANONYMIZATION, submitting);

        String restrictions = trimToNull(q.getRestrictionsOfUse());
        if (submitting && restrictions == null
                && ("YES".equals(restricted) || ethics.contains(ProposalOptions.ETHICS_CONSENT_WAIVER))) {
            errors.put("questionnaire.restrictionsOfUse", "YES".equals(restricted)
                    ? "Describe the restrictions of use"
                    : "List the restrictions of use that come with the consent waiver");
        }
        String ethicsOther = ethics.contains(ProposalOptions.OTHER) ? trimToNull(q.getEthicalApprovalOther()) : null;
        if (submitting && ethics.contains(ProposalOptions.OTHER) && ethicsOther == null) {
            errors.put("questionnaire.ethicalApprovalOther", "Describe the other ethical approval");
        }
        String countriesOther = countries.contains(ProposalOptions.OTHER) ? trimToNull(q.getCollectionCountriesOther()) : null;
        if (submitting && countries.contains(ProposalOptions.OTHER) && countriesOther == null) {
            errors.put("questionnaire.collectionCountriesOther", "Enter the other countries");
        }
        String anonymizationOther = ProposalOptions.OTHER.equals(anonymization) ? trimToNull(q.getAnonymizationOther()) : null;
        if (submitting && ProposalOptions.OTHER.equals(anonymization) && anonymizationOther == null) {
            errors.put("questionnaire.anonymizationOther", "Explain how the samples are anonymised");
        }
        if (submitting && ProposalOptions.ICF_ATTACHED.equals(icf)
                && (p.getId() == null || !attachmentRepository.existsByProposalIdAndIcfTemplateTrue(p.getId()))) {
            errors.put("questionnaire.icfProvision",
                    "Upload the ICF template(s) under Upload Supplemental Files and mark them as ICF templates");
        }

        if (!errors.isEmpty()) {
            throw new ProposalValidationException(submitting
                    ? "Please complete the highlighted fields before submitting."
                    : "Please correct the highlighted fields.", errors);
        }

        // ---- Amounts: always the server's own; totals the form sends are checked against them ----
        ProposalPricing.Result pricing = ProposalPricing.calculate(currency,
                items.stream().map(i -> new ProposalPricing.Line(i.getQuantity(), i.getBasePrice())).toList(),
                discount, shipping, body.isFreeShipping(), tax, transactionFeePercent);
        for (int i = 0; i < items.size(); i++) {
            BigDecimal sent = items.get(i).getLineTotal();
            BigDecimal calculated = pricing.lines().get(i).netSubtotal();
            if (sent != null && sent.compareTo(calculated) != 0) {
                errors.put("lineItems." + i + ".lineTotal",
                        "Line total doesn't match quantity × unit price (" + calculated.toPlainString() + ")");
            }
        }
        if (body.getTotalAmount() != null && body.getTotalAmount().compareTo(pricing.totalAmount()) != 0) {
            errors.put("totalAmount", "Total proposal amount doesn't match the sum of the line totals ("
                    + pricing.totalAmount().toPlainString() + ")");
        }
        if (!errors.isEmpty()) {
            throw new ProposalValidationException("The calculated amounts don't match. Please review the pricing.", errors);
        }

        // ---- Copy onto the entity ----
        p.setRequest(request);
        p.setProposalType(body.getProposalType());
        p.setTaxCategory(taxCategory);
        p.setCurrency(currency);
        p.setTransactionFeePercent(transactionFeePercent);
        p.setDiscountPercent(discount.setScale(2, java.math.RoundingMode.UNNECESSARY));
        p.setFreeShipping(body.isFreeShipping());
        p.setMessage(trimToNull(body.getMessage()));
        p.setShippingAddressKey(shippingKey);
        p.setShippingAddress(shippingAddress);
        p.setLegalEntity(legalEntity);
        p.setBillingAddress(legalEntity == null ? null : new AddressSnapshot(legalEntity.getLegalName(),
                legalEntity.getStreet(), legalEntity.getCity(), legalEntity.getState(), legalEntity.getPostalCode(),
                legalEntity.getCountry()));
        p.setShipsToClient(body.getShipsToClient());
        p.setTurnaroundMin(min);
        p.setTurnaroundMax(max);
        p.setTurnaroundUnit(body.getTurnaroundUnit());
        p.setNoExpiration(body.isNoExpiration());
        p.setExpirationDate(expiration);

        p.getQuestionnaireChoices().clear();
        p.getQuestionnaireChoices().addAll(choices);
        p.setIcfProvision(icf);
        p.setUsageRestricted(restricted);
        p.setRestrictionsOfUse(restrictions);
        p.setEthicalApprovalOther(ethicsOther);
        p.setCollectionCountriesOther(countriesOther);
        p.setPostMortem(postMortem);
        p.setHealthState(health);
        p.setVulnerablePopulation(vulnerable);
        p.setPathogenTesting(pathogen);
        p.setAnonymization(anonymization);
        p.setAnonymizationOther(anonymizationOther);

        syncLineItems(p, items, quoted, pricing);
        p.setNetSubtotal(pricing.netSubtotal());
        p.setShippingCost(pricing.shippingCost());
        p.setTaxAmount(pricing.taxAmount());
        p.setTotalAmount(pricing.totalAmount());
        p.setTransactionFeeAmount(pricing.transactionFeeAmount());
    }

    /**
     * The request lines the proposal's lines quote, index-aligned with them, or null when no line names a request line
     * (a proposal not tied to a request's line items). When any line names one, the proposal must have exactly one line
     * per request line, numbered 1, 2, 3… in the request's order, and must be linked to that request. The request lines
     * are only read; a proposal never changes them.
     */
    private List<CollectionLineItem> requestLines(Map<String, String> errors, SpecimenRequest request,
                                                  List<ProposalRequest.LineItem> items) {
        if (items.stream().allMatch(i -> i.getRequestLineItem() == null)) {
            return null;
        }
        if (request == null) {
            errors.putIfAbsent("requestId", "Choose the request whose line items this proposal quotes");
            return null;
        }
        List<CollectionLineItem> lines = requestLineRepository.findByRequestIdOrderByLineNumberAsc(request.getId());
        if (lines.size() != items.size()) {
            errors.put("lineItems", "Quote every line item of the request: it has " + lines.size()
                    + (lines.size() == 1 ? " line item" : " line items"));
            return null;
        }
        for (int i = 0; i < items.size(); i++) {
            if (!lines.get(i).getLineNumber().equals(items.get(i).getRequestLineItem())) {
                errors.put("lineItems", "The line items don't match the request's line items. Reload the page and try again.");
                return null;
            }
        }
        return lines;
    }

    /**
     * Updates the existing rows in place (row i = Line Item i+1), adds new ones and removes extra ones, so the
     * (proposal_id, position) unique key never sees two rows with the same position during the flush. Lines quoting a
     * request line take its product type and description, so the request's original wording is kept exactly.
     */
    private static void syncLineItems(Proposal p, List<ProposalRequest.LineItem> items, List<CollectionLineItem> quoted,
                                      ProposalPricing.Result pricing) {
        List<ProposalLineItem> rows = p.getLineItems();
        while (rows.size() > items.size()) {
            rows.remove(rows.size() - 1);
        }
        for (int i = 0; i < items.size(); i++) {
            ProposalLineItem row;
            if (i < rows.size()) {
                row = rows.get(i);
            } else {
                row = new ProposalLineItem();
                row.setProposal(p);
                row.setPosition(i);
                rows.add(row);
            }
            ProposalRequest.LineItem item = items.get(i);
            CollectionLineItem original = quoted == null ? null : quoted.get(i);
            row.setRequestLineItem(original);
            row.setTitle(original != null ? original.getProductType() : trimToNull(item.getTitle()));
            row.setDescription(original != null ? original.getDescription() : trimToNull(item.getDescription()));
            row.setQuantity(item.getQuantity());
            row.setBasePrice(item.getBasePrice());
            row.setNetPrice(pricing.lines().get(i).netPrice());
            row.setNetSubtotal(pricing.lines().get(i).netSubtotal());
        }
    }

    private static void checkQuantity(Map<String, String> errors, String field, BigDecimal value, boolean submitting) {
        if (value == null) {
            if (submitting) {
                errors.put(field, "Enter a quantity");
            }
        } else if (value.signum() <= 0) {
            errors.put(field, "Quantity must be greater than 0");
        } else if (value.compareTo(MAX_QUANTITY) > 0) {
            errors.put(field, "Quantity can be at most 1,000,000");
        } else if (decimals(value) > 3) {
            errors.put(field, "Use at most 3 decimal places");
        }
    }

    private static void checkAmount(Map<String, String> errors, String field, BigDecimal value, int minor,
                                    boolean required, String requiredMessage) {
        if (value == null) {
            if (required) {
                errors.put(field, requiredMessage);
            }
        } else if (value.signum() < 0) {
            errors.put(field, "Can't be negative");
        } else if (value.compareTo(MAX_AMOUNT) >= 0) {
            errors.put(field, "Must be less than 1,000,000,000");
        } else if (decimals(value) > minor) {
            errors.put(field, minor == 0 ? "This currency has no decimal places" : "Use at most " + minor + " decimal places");
        }
    }

    private static void checkTurnaround(Map<String, String> errors, String field, Integer value, boolean submitting,
                                        String requiredMessage) {
        if (value == null) {
            if (submitting) {
                errors.put(field, requiredMessage);
            }
        } else if (value < 0) {
            errors.put(field, "Can't be negative");
        } else if (value > MAX_TURNAROUND) {
            errors.put(field, "Can be at most 100,000");
        }
    }

    /** Unknown codes are refused; every ticked code becomes one row. Returns the codes. */
    private static Set<String> multi(Map<String, String> errors, String field, String question, Collection<String> raw,
                                     boolean submitting, Set<QuestionnaireChoice> out) {
        Set<String> allowed = ProposalOptions.MULTI_CHOICES.get(question);
        Set<String> picked = new LinkedHashSet<>();
        if (raw != null) {
            for (String code : raw) {
                if (code == null || !allowed.contains(code)) {
                    errors.put(field, "Choose from the listed options");
                    return Set.of();
                }
                picked.add(code);
            }
        }
        if (submitting && picked.isEmpty()) {
            errors.put(field, "Select at least one option");
        }
        picked.forEach(code -> out.add(new QuestionnaireChoice(question, code)));
        return picked;
    }

    private static String single(Map<String, String> errors, String field, String raw, Set<String> allowed, boolean submitting) {
        String value = trimToNull(raw);
        if (value == null) {
            if (submitting) {
                errors.put(field, "Select an option");
            }
            return null;
        }
        if (!allowed.contains(value)) {
            errors.put(field, "Choose from the listed options");
            return null;
        }
        return value;
    }

    /**
     * The earliest calendar date it can currently be anywhere (UTC−12), so a date that is "today" for the user is
     * never refused because of the server's time zone. The form itself checks against the user's own date.
     */
    static LocalDate earliestToday() {
        return LocalDate.now(ZoneOffset.ofHours(-12));
    }

    private static int decimals(BigDecimal value) {
        return Math.max(value.stripTrailingZeros().scale(), 0);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    ProposalResponse toResponse(Proposal p) {
        ProposalRequest.Questionnaire q = new ProposalRequest.Questionnaire();
        q.setConsentStatuses(codes(p, ProposalOptions.Q_CONSENT));
        q.setEthicalApprovals(codes(p, ProposalOptions.Q_ETHICS));
        q.setCollectionCountries(codes(p, ProposalOptions.Q_COUNTRIES));
        q.setDonorAgeCategories(codes(p, ProposalOptions.Q_AGE));
        q.setIcfProvision(p.getIcfProvision());
        q.setUsageRestricted(p.getUsageRestricted());
        q.setRestrictionsOfUse(p.getRestrictionsOfUse());
        q.setEthicalApprovalOther(p.getEthicalApprovalOther());
        q.setCollectionCountriesOther(p.getCollectionCountriesOther());
        q.setPostMortem(p.getPostMortem());
        q.setHealthState(p.getHealthState());
        q.setVulnerablePopulation(p.getVulnerablePopulation());
        q.setPathogenTesting(p.getPathogenTesting());
        q.setAnonymization(p.getAnonymization());
        q.setAnonymizationOther(p.getAnonymizationOther());

        List<ProposalResponse.LineItem> lines = p.getLineItems().stream()
                .map(l -> new ProposalResponse.LineItem(l.getTitle(), l.getDescription(), l.getQuantity(),
                        l.getBasePrice(), l.getNetPrice(), l.getNetSubtotal(),
                        l.getRequestLineItem() == null ? null : l.getRequestLineItem().getLineNumber()))
                .toList();
        List<ProposalResponse.Attachment> attachments = p.getId() == null ? List.of()
                : attachmentRepository.findInfoByProposalId(p.getId()).stream()
                .map(a -> new ProposalResponse.Attachment(a.id(), a.fileName(), a.contentType(), a.sizeBytes(),
                        a.icfTemplate(), a.uploadedAt()))
                .toList();
        SpecimenRequest request = p.getRequest();
        return new ProposalResponse(
                p.getId(), p.getStatus(),
                request == null ? null : request.getId(),
                request == null ? null : SpecimenRequestResponse.from(request).requestNumber(),
                p.getProposalType(),
                p.getTaxCategory() == null ? null : p.getTaxCategory().getId(),
                p.getTaxCategory() == null ? null : p.getTaxCategory().getName(),
                p.getCurrency(), lines, p.getNetSubtotal(), p.getShippingCost(), p.isFreeShipping(), p.getTaxAmount(),
                p.getDiscountPercent(), p.getTotalAmount(), p.getTransactionFeePercent(), p.getTransactionFeeAmount(),
                p.getTotalAmount().subtract(p.getTransactionFeeAmount()),
                p.getMessage(), p.getShippingAddressKey(), AddressResponse.from(p.getShippingAddress()),
                p.getLegalEntity() == null ? null : p.getLegalEntity().getId(), AddressResponse.from(p.getBillingAddress()),
                p.getShipsToClient(), p.getTurnaroundMin(), p.getTurnaroundMax(), p.getTurnaroundUnit(),
                p.isNoExpiration(), p.getExpirationDate(), q, attachments,
                p.getCreatedAt(), p.getUpdatedAt(), p.getSubmittedAt());
    }

    private static List<String> codes(Proposal p, String question) {
        return new ArrayList<>(p.getQuestionnaireChoices().stream()
                .filter(c -> c.getQuestion().equals(question))
                .map(QuestionnaireChoice::getChoice)
                .sorted()
                .toList());
    }
}
