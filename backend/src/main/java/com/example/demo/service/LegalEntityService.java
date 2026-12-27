package com.example.demo.service;

import com.example.demo.dto.AddressDetails;
import com.example.demo.dto.LegalEntityRequest;
import com.example.demo.dto.LegalEntityResponse;
import com.example.demo.entity.LegalEntity;
import com.example.demo.entity.Organization;
import com.example.demo.exception.InvalidFieldException;
import com.example.demo.repository.LegalEntityRepository;
import com.example.demo.repository.ProposalRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

/**
 * Legal entities and their billing addresses (Billing › Legal Entities). The organization always comes from the
 * session; an id of another company is treated as not found.
 */
@Service
public class LegalEntityService {

    static final int MAX_ENTITIES = 20;
    private static final Set<String> COUNTRIES = Set.of(Locale.getISOCountries());

    private final LegalEntityRepository repository;
    private final ProposalRepository proposalRepository;

    public LegalEntityService(LegalEntityRepository repository, ProposalRepository proposalRepository) {
        this.repository = repository;
        this.proposalRepository = proposalRepository;
    }

    @Transactional(readOnly = true)
    public List<LegalEntityResponse> list(Long organizationId) {
        return repository.findByOrganizationIdOrderByLegalNameAsc(organizationId).stream().map(LegalEntityResponse::from).toList();
    }

    @Transactional
    public LegalEntityResponse create(Organization org, LegalEntityRequest body) {
        if (repository.countByOrganizationId(org.getId()) >= MAX_ENTITIES) {
            throw new InvalidFieldException("legalName", "You can store up to " + MAX_ENTITIES + " legal entities");
        }
        LegalEntity entity = new LegalEntity();
        entity.setOrganization(org);
        apply(entity, body);
        return LegalEntityResponse.from(repository.saveAndFlush(entity));
    }

    @Transactional
    public Optional<LegalEntityResponse> update(Long organizationId, Long id, LegalEntityRequest body) {
        return repository.findByIdAndOrganizationId(id, organizationId).map(entity -> {
            apply(entity, body);
            return LegalEntityResponse.from(repository.saveAndFlush(entity));
        });
    }

    /** Drafts that pointed at it lose the link; submitted proposals keep the billing address they were submitted with. */
    @Transactional
    public boolean delete(Long organizationId, Long id) {
        Optional<LegalEntity> found = repository.findByIdAndOrganizationId(id, organizationId);
        if (found.isEmpty()) {
            return false;
        }
        proposalRepository.clearLegalEntity(id);
        repository.delete(found.get());
        return true;
    }

    private static void apply(LegalEntity entity, LegalEntityRequest body) {
        AddressDetails a = body.getBillingAddress();
        String country = a.getCountry().trim().toUpperCase(Locale.ROOT);
        if (!COUNTRIES.contains(country)) {
            throw new InvalidFieldException("billingAddress.country", "Please choose a country");
        }
        entity.setLegalName(body.getLegalName().trim());
        entity.setStreet(a.getStreet().trim());
        entity.setCity(a.getCity().trim());
        entity.setState(a.getState().trim());
        entity.setPostalCode(a.getPostalCode().trim());
        entity.setCountry(country);
    }
}
