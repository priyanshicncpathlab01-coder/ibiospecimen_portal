package com.example.demo.service;

import com.example.demo.dto.CollectionRequirementsDto;
import com.example.demo.entity.SpecimenRequest;
import com.example.demo.entity.SpecimenType;
import com.example.demo.exception.InvalidFieldException;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Plain unit tests (no Spring context or database) for Request ID format checks and the request summary. */
class RequestIdUnitTests {

    @Test
    void requestCodeIsRequiredAndMustBeThreeDigits() {
        assertEquals("requestCode", assertThrows(InvalidFieldException.class,
                () -> RequestIdService.checkFormat(null)).getField());
        assertThrows(InvalidFieldException.class, () -> RequestIdService.checkFormat(99));
        assertThrows(InvalidFieldException.class, () -> RequestIdService.checkFormat(1000));
        assertThrows(InvalidFieldException.class, () -> RequestIdService.checkFormat(-5));
        assertDoesNotThrow(() -> RequestIdService.checkFormat(100));
        assertDoesNotThrow(() -> RequestIdService.checkFormat(583));
        assertDoesNotThrow(() -> RequestIdService.checkFormat(999));
    }

    @Test
    void singleSpecimenNamedLikeADashboardTypeUsesThatType() {
        SpecimenRequest request = new SpecimenRequest();
        CollectionRequirementService.summarizeSpecimens(request, List.of(item("Serum", 2)));
        assertEquals(SpecimenType.SERUM, request.getSpecimenType());
        assertNull(request.getSpecimenTypeOther());
        assertEquals(2, request.getQuantity());
    }

    @Test
    void otherSpecimensAreListedAsOtherAndQuantitiesSummed() {
        SpecimenRequest request = new SpecimenRequest();
        CollectionRequirementService.summarizeSpecimens(request,
                List.of(item("FFPE Block", 1), item("Plasma - EDTA", 3), item("FFPE Block", 2)));
        assertEquals(SpecimenType.OTHER, request.getSpecimenType());
        assertEquals("FFPE Block, Plasma - EDTA", request.getSpecimenTypeOther());
        assertEquals(6, request.getQuantity());
    }

    @Test
    void longSpecimenListIsCutToTheColumnSize() {
        SpecimenRequest request = new SpecimenRequest();
        CollectionRequirementService.summarizeSpecimens(request,
                List.of(item("A".repeat(100), 1), item("B".repeat(100), 1)));
        assertEquals(120, request.getSpecimenTypeOther().length());
        assertTrue(request.getSpecimenTypeOther().endsWith("…"));
    }

    private static CollectionRequirementsDto.SpecimenItem item(String type, int quantity) {
        CollectionRequirementsDto.SpecimenItem item = new CollectionRequirementsDto.SpecimenItem();
        item.setSpecimenType(type);
        item.setQuantityPerCase(quantity);
        return item;
    }
}
